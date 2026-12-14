"""Chat over REST: participants only, both sides see their chats, unread counts, report and block, account deletion."""

from unittest.mock import patch

import frappe
from frappe.client import get as rest_get
from frappe.client import get_list as rest_get_list
from frappe.client import insert as rest_insert
from frappe.client import set_value as rest_set_value
from frappe.tests import IntegrationTestCase

from pyaarepets.api.chat import mark_chat_read, report_chat, start_chat
from pyaarepets.tests.utils import make_pet_parent, make_provider


class TestChat(IntegrationTestCase):
	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)
		self.chat = start_chat(self.provider)

	def tearDown(self):
		frappe.set_user("Administrator")

	def send(self, text):
		return rest_insert({"doctype": "Chat Message", "chat": self.chat, "text": text})

	def test_both_sides_chat_and_the_business_sees_all_its_chats(self):
		self.send("Hi, can I book a bath?")
		other_parent = make_pet_parent("Ravi Shah", login=True)
		start_chat(self.provider)
		frappe.set_user(self.provider_user)
		chats = frappe.get_list("Chat", fields=["parent_name", "provider_unread"], order_by="parent_name asc")
		self.assertEqual(
			[(c.parent_name, c.provider_unread) for c in chats], [("Asha Patel", 1), ("Ravi Shah", 0)]
		)
		self.send("Sure, 5 pm?")
		frappe.set_user(self.parent)
		texts = frappe.get_list(
			"Chat Message", filters={"chat": self.chat}, pluck="text", order_by="creation asc"
		)
		self.assertEqual(texts, ["Hi, can I book a bath?", "Sure, 5 pm?"])
		frappe.set_user(other_parent)
		self.assertEqual(frappe.get_list("Chat Message", pluck="name"), [])

	def test_mark_read_clears_only_my_count(self):
		self.send("Hello")
		frappe.set_user(self.provider_user)
		self.send("Hi!")
		mark_chat_read(self.chat)
		self.assertEqual(frappe.db.get_value("Chat", self.chat, ["provider_unread", "parent_unread"]), (0, 1))

	def test_reading_records_the_time_and_tells_the_sender(self):
		self.send("Hello")
		frappe.set_user(self.provider_user)
		with patch("frappe.publish_realtime") as publish:
			mark_chat_read(self.chat)
			mark_chat_read(self.chat)  # nothing new to read: no second event
		read_on = frappe.db.get_value("Chat", self.chat, "provider_last_read_on")
		self.assertIsNotNone(read_on)
		events = [c for c in publish.call_args_list if c.args[0] == "chat_read"]
		self.assertEqual(len(events), 1)
		self.assertEqual(events[0].kwargs["user"], self.parent)
		self.assertEqual(events[0].args[1]["reader"], self.provider_user)
		self.assertEqual(str(events[0].args[1]["read_on"]), str(read_on))
		self.assertIsNone(frappe.db.get_value("Chat", self.chat, "parent_last_read_on"))
		frappe.set_user(self.parent)  # the sender sees it over REST, as the app reads it
		listed = rest_get_list("Chat", fields=["name", "provider_last_read_on", "parent_last_read_on"])
		self.assertEqual(
			[(c["provider_last_read_on"], c["parent_last_read_on"]) for c in listed], [(read_on, None)]
		)

	def test_outsiders_cannot_read_or_post(self):
		self.send("Private")
		frappe.set_user(make_pet_parent())
		self.assertEqual(frappe.get_list("Chat", pluck="name"), [])
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Chat", self.chat).check_permission("read")
		with self.assertRaises(frappe.PermissionError):
			self.send("Let me in")
		with self.assertRaises(frappe.PermissionError):
			mark_chat_read(self.chat)

	def test_messages_and_chat_summary_cannot_be_edited(self):
		message = self.send("Original")
		with self.assertRaises(frappe.PermissionError):
			rest_set_value("Chat Message", message["name"], "text", "Changed")
		with self.assertRaises(frappe.PermissionError):
			rest_set_value("Chat", self.chat, "provider_unread", 0)

	def test_deleting_the_user_deletes_their_chats(self):
		message = self.send("Hello")
		frappe.set_user("Administrator")
		frappe.delete_doc("User", self.parent)
		self.assertFalse(frappe.db.exists("Chat", self.chat))
		self.assertFalse(frappe.db.exists("Chat Message", message["name"]))


class TestChatReport(IntegrationTestCase):
	"""Report and block: per chat, immediate, both sides, only an admin unblocks."""

	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)
		self.chat = start_chat(self.provider)

	def tearDown(self):
		frappe.set_user("Administrator")

	def send(self, text):
		return rest_insert({"doctype": "Chat Message", "chat": self.chat, "text": text})

	def report(self, reason="Spam", note="Sends ads"):
		report_chat(self.chat, reason, note)

	def test_reporting_blocks_the_chat_for_both_sides_at_once(self):
		self.send("Hello")
		self.report()
		with self.assertRaises(frappe.PermissionError):
			self.send("Again")
		frappe.set_user(self.provider_user)
		with self.assertRaises(frappe.PermissionError):
			self.send("Reply")
		frappe.set_user(self.parent)
		self.assertEqual(start_chat(self.provider), self.chat)  # no fresh chat with the same business
		alert = frappe.get_all(
			"Notification Log",
			filters={"document_type": "Chat", "document_name": self.chat, "for_user": "Administrator"},
			pluck="subject",
		)
		self.assertEqual(alert, ["Chat reported and blocked: Spam"])

	def test_the_block_covers_only_this_pair(self):
		self.report()
		other_parent = make_pet_parent("Ravi Shah", login=True)
		other_chat = start_chat(self.provider)
		rest_insert({"doctype": "Chat Message", "chat": other_chat, "text": "Hi"})
		frappe.set_user(self.provider_user)
		rest_insert({"doctype": "Chat Message", "chat": other_chat, "text": "Hello Ravi"})
		self.assertTrue(other_parent)

	def test_the_business_can_report_too_and_reports_need_a_reason(self):
		frappe.set_user(self.provider_user)
		with self.assertRaises(frappe.ValidationError):
			self.report(reason="Bored")
		self.report(reason="Abusive or rude", note="")
		self.assertEqual(
			frappe.db.get_value("Chat", self.chat, ["blocked", "blocked_by"]), (1, self.provider_user)
		)
		with self.assertRaises(frappe.ValidationError):
			self.report()

	def test_outsiders_cannot_report(self):
		frappe.set_user(make_pet_parent())
		with self.assertRaises(frappe.PermissionError):
			self.report()
		self.assertFalse(frappe.db.get_value("Chat", self.chat, "blocked"))

	def test_participants_cannot_unblock_or_read_the_report(self):
		self.report(note="<b>ads</b>")
		with self.assertRaises(frappe.PermissionError):
			rest_set_value("Chat", self.chat, "blocked", 0)
		frappe.set_user(self.provider_user)
		seen = rest_get("Chat", self.chat)
		self.assertEqual((seen["blocked"], seen["blocked_by"]), (1, self.parent))
		self.assertEqual((seen["report_reason"], seen["report_note"]), (None, None))
		listed = frappe.get_list("Chat", fields=["name", "report_reason", "report_note"])
		self.assertEqual([(c.report_reason, c.report_note) for c in listed], [(None, None)])
		frappe.set_user("Administrator")
		self.assertEqual(frappe.db.get_value("Chat", self.chat, "report_note"), "&lt;b&gt;ads&lt;/b&gt;")

	def test_an_admin_unblocks_and_the_chat_works_again(self):
		self.report()
		frappe.set_user("Administrator")
		frappe.get_doc("Chat", self.chat).update({"blocked": 0}).save()
		frappe.set_user(self.parent)
		self.send("Sorry, my mistake")
