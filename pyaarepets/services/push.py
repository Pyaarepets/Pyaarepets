"""Web Push: the browsers' own push services (Google, Mozilla, Apple), with our VAPID keys and no Firebase.

Each subscribed browser is a Push Subscription row; ones the push service says are gone are deleted.
"""

import json

import frappe
from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid, b64urlencode
from pywebpush import WebPushException, webpush

SETTINGS = "Web Push Settings"
TTL = 24 * 60 * 60  # a phone that's off for a day still gets the alert when it comes back
GONE = (404, 410)


def ensure_keys() -> None:
	"""Create the site's VAPID key pair once (install and migrate); it must never change."""
	if frappe.db.get_single_value(SETTINGS, "vapid_public_key"):
		return
	vapid = Vapid()
	vapid.generate_keys()
	settings = frappe.get_single(SETTINGS)
	settings.vapid_public_key = b64urlencode(
		vapid.public_key.public_bytes(
			serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
		)
	)
	settings.vapid_private_key = b64urlencode(
		vapid.private_key.private_numbers().private_value.to_bytes(32, "big")
	)
	settings.save()


def public_key() -> str:
	return frappe.db.get_single_value(SETTINGS, "vapid_public_key")


def push(user: str, title: str, body: str, url: str, tag: str) -> None:
	"""Alert every browser ``user`` subscribed, in the background after the current request commits."""
	if frappe.db.exists("Push Subscription", {"user": user}):
		payload = json.dumps({"title": title, "body": body, "url": url, "tag": tag})
		frappe.enqueue(send, user=user, payload=payload, enqueue_after_commit=True, now=frappe.in_test)


def send(user: str, payload: str) -> None:
	key = frappe.get_single(SETTINGS).get_password("vapid_private_key")
	contact = f"mailto:{frappe.get_hooks('app_email', app_name='pyaarepets')[0]}"
	subscriptions = frappe.get_all(
		"Push Subscription", filters={"user": user}, fields=["name", "endpoint", "p256dh", "auth"]
	)
	for sub in subscriptions:
		try:
			webpush(
				{"endpoint": sub.endpoint, "keys": {"p256dh": sub.p256dh, "auth": sub.auth}},
				payload,
				vapid_private_key=key,
				vapid_claims={"sub": contact},  # webpush adds aud and exp to this dict
				ttl=TTL,
			)
		except WebPushException as e:
			if e.response is not None and e.response.status_code in GONE:
				frappe.db.delete("Push Subscription", sub.name)
			else:
				frappe.log_error(
					"Web Push failed", reference_doctype="Push Subscription", reference_name=sub.name
				)
