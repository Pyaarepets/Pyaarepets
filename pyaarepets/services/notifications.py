"""In-app notifications via Frappe's standard Notification Log (bell icon / PP-17).

Notifications and emails never include health details, only a prompt to open PyaarePets.
"""

import frappe
from frappe.desk.doctype.notification_log.notification_log import enqueue_create_notification


def notify(user: str | None, subject: str, doc=None, link: str | None = None) -> None:
	"""Notify ``user``; ``link`` is the web-app page the notification opens."""
	if not user or user in ("Guest", "Administrator"):
		return
	payload = {"type": "Alert", "subject": subject, "from_user": frappe.session.user, "link": link}
	if doc is not None:
		payload.update(document_type=doc.doctype, document_name=doc.name)
	enqueue_create_notification(user, payload)
