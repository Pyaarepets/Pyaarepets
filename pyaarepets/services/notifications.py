"""In-app notifications via Frappe's standard Notification Log (bell icon / PP-17).

Notifications and emails never include health details, only a prompt to open PyaarePets.
"""

import frappe
from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification
from frappe.utils.user import get_users_with_role


def notify(user: str | None, subject: str, doc=None, link: str | None = None) -> None:
	"""Notify ``user``; ``link`` is the web-app page the notification opens."""
	if not user or user in ("Guest", "Administrator"):
		return
	enqueue_create_notification(user, _payload(subject, doc, link))


def notify_admins(subject: str, doc) -> None:
	"""Notify every System Manager (Administrator included); the notification opens ``doc`` in Desk."""
	admins = ["Administrator", *get_users_with_role("System Manager")]
	# Frappe finds the recipients by email, not by user name.
	emails = frappe.get_all("User", filters={"name": ("in", admins), "email": ("is", "set")}, pluck="email")
	enqueue_create_notification(emails, _payload(subject, doc, None))


def _payload(subject: str, doc, link: str | None) -> dict:
	payload = {"type": "Alert", "subject": subject, "from_user": frappe.session.user, "link": link}
	if doc is not None:
		payload.update(document_type=doc.doctype, document_name=doc.name)
	return payload
