"""In-app notifications for a user's own support requests and listing reports (ERPNext Issues)."""

import frappe
from frappe import _

from pyaarepets.services.notifications import notify

REPORT_TOPIC = "Listing Report"


def notify_raiser(doc, method=None) -> None:
	"""Tell the user their request arrived, and when it is resolved or closed (case number only)."""
	if not doc.raised_by or not frappe.db.exists("User", doc.raised_by):
		return
	if method == "after_insert":
		kind = _("report") if doc.issue_type == REPORT_TOPIC else _("support request")
		subject = _("We've received your {0} {1}").format(kind, doc.name)
	elif doc.status in ("Resolved", "Closed") and doc.has_value_changed("status"):
		subject = _("Your support request {0} is {1}").format(doc.name, _(doc.status).lower())
	else:
		return
	notify(doc.raised_by, subject, doc, f"/help/cases/{doc.name}")
