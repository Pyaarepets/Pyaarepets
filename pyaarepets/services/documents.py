"""Daily expiry of verification documents."""

import frappe
from frappe import _
from frappe.utils import add_days, formatdate, today

from pyaarepets.services.notifications import notify


# Days before the expiry date on which the business is reminded.
REMIND_DAYS = (30, 7, 1)


def remind_expiring_documents() -> None:
	"""Runs daily, so each reminder is sent once."""
	rows = frappe.get_all(
		"Service Provider Evidence",
		filters={
			"expires_on": ("in", [add_days(today(), days) for days in REMIND_DAYS]),
			"review_status": "Accepted",
		},
		fields=["parent", "evidence_name", "expires_on"],
	)
	for row in rows:
		doc = frappe.get_doc("Service Provider", row.parent)
		subject = _("{0} expires on {1}. Upload a new one from your business page.").format(
			row.evidence_name, formatdate(row.expires_on)
		)
		notify(doc.user, subject, doc, "/business")


def expire_documents() -> None:
	rows = frappe.get_all(
		"Service Provider Evidence",
		filters={"expires_on": ("<", today()), "review_status": "Accepted"},
		fields=["name", "parent", "evidence_name"],
	)
	for row in rows:
		frappe.db.set_value("Service Provider Evidence", row.name, "review_status", "Expired")
		doc = frappe.get_doc("Service Provider", row.parent)
		notify(doc.user, _("{0} has expired. Upload a new one.").format(row.evidence_name), doc, "/business")
