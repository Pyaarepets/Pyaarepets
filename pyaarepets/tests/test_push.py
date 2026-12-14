"""Web Push for chat: VAPID keys, each user's browser subscriptions, alerts on new messages, gone browsers removed.

Run: bench --site <test-site> run-tests --app pyaarepets --module pyaarepets.tests.test_push
"""

import json
from unittest.mock import patch

import frappe
from frappe.client import insert as rest_insert
from frappe.tests import IntegrationTestCase
from pywebpush import WebPushException
from requests import Response

from pyaarepets.api.chat import start_chat
from pyaarepets.services import push
from pyaarepets.tests.utils import make_pet_parent, make_provider
from pyaarepets.www.frontend import get_boot

ENDPOINT = "https://fcm.googleapis.com/fcm/send/device-1"


def subscribe(endpoint=ENDPOINT):
	return rest_insert(
		{"doctype": "Push Subscription", "endpoint": endpoint, "p256dh": "BPublicKey", "auth": "secret"}
	)


def refused(status: int) -> WebPushException:
	response = Response()
	response.status_code = status
	return WebPushException("push refused", response=response)


class TestPush(IntegrationTestCase):
	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)
		self.chat = start_chat(self.provider)

	def tearDown(self):
		frappe.set_user("Administrator")

	def send(self, text):
		with patch("pyaarepets.services.push.webpush") as webpush:
			rest_insert({"doctype": "Chat Message", "chat": self.chat, "text": text})
		return webpush

	def test_keys_are_made_once_and_the_public_key_is_in_the_page(self):
		key = get_boot().push_key
		self.assertEqual(len(key), 87)  # base64url of an uncompressed P-256 point
		frappe.set_user("Administrator")
		push.ensure_keys()
		self.assertEqual(push.public_key(), key)
		self.assertEqual(len(frappe.get_single("Web Push Settings").get_password("vapid_private_key")), 43)

	def test_a_browser_belongs_to_whoever_signed_in_on_it_last(self):
		subscribe()
		frappe.set_user(self.provider_user)
		mine = subscribe()
		self.assertEqual(mine["user"], self.provider_user)
		self.assertEqual(
			frappe.get_all("Push Subscription", filters={"endpoint": ENDPOINT}, pluck="user"),
			[self.provider_user],
		)
		frappe.set_user(self.parent)
		self.assertEqual(frappe.get_list("Push Subscription", pluck="name"), [])
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Push Subscription", mine["name"]).check_permission("read")

	def test_every_new_message_alerts_the_receivers_browsers_with_its_text(self):
		frappe.set_user(self.provider_user)
		subscribe()
		subscribe("https://updates.push.services.mozilla.com/wpush/v2/laptop")
		frappe.set_user(self.parent)
		webpush = self.send("My dog has a skin rash")
		self.assertEqual(webpush.call_count, 2)
		subscription, payload = webpush.call_args.args
		self.assertEqual(subscription["keys"], {"p256dh": "BPublicKey", "auth": "secret"})
		self.assertEqual(
			json.loads(payload),
			{
				"title": "New message from Asha Patel",
				"body": "My dog has a skin rash",
				"url": f"/chats/{self.chat}",
				"tag": self.chat,
			},
		)
		self.assertEqual(webpush.call_args.kwargs["vapid_claims"]["sub"], "mailto:pyaarepetsweb@gmail.com")
		self.assertEqual(self.send("x" * 200).call_count, 2)  # every message, not only the first unread
		self.assertEqual(json.loads(self.send("x" * 200).call_args.args[1])["body"], "x" * 140)

	def test_nothing_is_sent_to_users_without_a_browser_subscribed(self):
		subscribe()  # the sender's own browser
		self.assertEqual(self.send("Hello").call_count, 0)

	def test_browsers_the_push_service_says_are_gone_are_removed(self):
		frappe.set_user(self.provider_user)
		gone = subscribe()["name"]
		broken = subscribe("https://web.push.apple.com/device-2")["name"]
		frappe.set_user(self.parent)

		def push_service(subscription, *args, **kwargs):
			raise refused(410 if subscription["endpoint"] == ENDPOINT else 500)

		with (
			patch("pyaarepets.services.push.webpush", side_effect=push_service),
			patch("frappe.log_error") as log_error,
		):
			rest_insert({"doctype": "Chat Message", "chat": self.chat, "text": "Hi"})
		self.assertFalse(frappe.db.exists("Push Subscription", gone))
		self.assertTrue(frappe.db.exists("Push Subscription", broken))
		log_error.assert_called_once()
