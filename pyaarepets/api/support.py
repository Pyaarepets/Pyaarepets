"""Help & support (PP-18) and listing reports, stored as ERPNext's standard **Issue**.

Support agents work them in Desk with ERPNext's "Support Team" role. Users only ever see their own
cases, and the case never carries pet health data.
"""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services.accounts import require_login
from pyaarepets.utils.validation import clean_text

SUPPORT_TOPICS = ("Enquiries", "Pet Records", "Account & Privacy", "Something Else")
REPORT_TOPIC = "Listing Report"
ISSUE_TYPES = (*SUPPORT_TOPICS, REPORT_TOPIC)
REPORT_REASONS = ("Misleading information", "Inappropriate conduct", "Not a real business", "Other")


def _create_issue(issue_type: str, subject: str, description: str) -> dict:
	user = require_login()
	subject = clean_text(subject)
	description = (description or "").strip()
	if not 3 <= len(subject) <= 140:
		frappe.throw(_("Add a short subject."))
	if not 10 <= len(description) <= 5000:
		frappe.throw(_("Tell us what happened (at least 10 characters)."))
	issue = frappe.get_doc(
		{
			"doctype": "Issue",
			"subject": subject,
			"description": frappe.utils.escape_html(description),
			"raised_by": frappe.db.get_value("User", user, "email"),
			"issue_type": issue_type,
			"via_customer_portal": 1,
		}
	).insert(ignore_permissions=True)  # users can't read Issue in Desk; they see their own cases below
	return {
		"name": issue.name,
		"subject": issue.subject,
		"status": issue.status,
		"opening_date": issue.opening_date,
	}


@frappe.whitelist(methods=["POST"])
@rate_limit(limit=10, seconds=60 * 60)
def create_case(topic: str, subject: str, message: str):
	if topic not in SUPPORT_TOPICS:
		frappe.throw(_("Choose a topic."))
	return _create_issue(topic, subject, message)


@frappe.whitelist(methods=["POST"])
@rate_limit(limit=10, seconds=60 * 60)
def report_listing(service_provider: str, reason: str, details: str):
	if reason not in REPORT_REASONS:
		frappe.throw(_("Choose a reason."))
	business = frappe.db.get_value(
		"Service Provider", {"name": service_provider, "status": "Approved"}, "business_name"
	)
	if not business:
		frappe.throw(_("This provider isn't available on PyaarePets."), frappe.DoesNotExistError)
	return _create_issue(REPORT_TOPIC, f"{reason}: {business} ({service_provider})", details)


@frappe.whitelist(methods=["GET"])
def list_my_cases():
	email = frappe.db.get_value("User", require_login(), "email")
	return frappe.get_all(
		"Issue",
		filters={"raised_by": email},
		fields=["name", "subject", "status", "issue_type", "opening_date"],
		order_by="creation desc",
	)
