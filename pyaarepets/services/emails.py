"""PyaarePets emails: wording lives in Email Templates (editable in Desk), the layout in code.

Each template is created once with default wording; later Desk edits are never overwritten.
The header shows the Website Settings app logo when one is set, otherwise the brand name.
"""

from urllib.parse import urlparse

import frappe
from frappe import _
from frappe.utils import get_url

VERIFICATION_CODE = "PyaarePets Verification Code"
WELCOME_PET_PARENT = "PyaarePets Welcome Pet Parent"
WELCOME_BUSINESS = "PyaarePets Welcome Business"

DEFAULTS = {
	VERIFICATION_CODE: ("Your PyaarePets verification code", "verification_code.html"),
	WELCOME_PET_PARENT: ("Welcome to PyaarePets, {{ first_name }}!", "welcome_pet_parent.html"),
	WELCOME_BUSINESS: ("Welcome to PyaarePets, {{ first_name }}!", "welcome_business.html"),
}


def _default_template(name: str):
	"""An unsaved Email Template with the built-in wording."""
	subject, file = DEFAULTS[name]
	return frappe.get_doc(
		{
			"doctype": "Email Template",
			"__newname": name,
			"subject": subject,
			"use_html": 1,
			"response_html": frappe.read_file(frappe.get_app_path("pyaarepets", "templates", "emails", file)),
		}
	)


def ensure_email_templates() -> None:
	"""Create the Email Templates that don't exist yet; existing ones keep their Desk edits."""
	for name in DEFAULTS:
		if not frappe.db.exists("Email Template", name):
			_default_template(name).insert()


def _template(name: str):
	"""The Desk-edited template, or the built-in wording if it was deleted or renamed in Desk.

	A missing template must not stop codes being sent; for visitors Frappe would report it
	as a permission error on Email Template.
	"""
	if frappe.db.exists("Email Template", name):
		return frappe.get_doc("Email Template", name)
	frappe.log_error(
		title="PyaarePets: Email Template missing",
		message=f"Email Template '{name}' was not found, so the built-in wording was used. "
		"Run `bench migrate` to create it again, then edit it in Desk.",
	)
	return _default_template(name)


def render(template: str, context: dict) -> tuple[str, str]:
	"""Subject and full HTML for an Email Template, wrapped in the PyaarePets layout."""
	doc = _template(template)
	context = {"app_url": get_url(), **context}
	logo = frappe.db.get_single_value("Website Settings", "app_logo")
	html = frappe.get_template("pyaarepets/templates/emails/pyaarepets_layout.html").render(
		{
			"content": doc.get_formatted_response(context),
			"logo": get_url(logo) if logo else None,
			"site_url": get_url(),
			"site_host": urlparse(get_url()).netloc,
		},
	)
	return doc.get_formatted_subject(context), html


def send_notice(recipient: str, subject: str, path: str, doc) -> None:
	"""A short email that points to a page of the app; it never carries pet or health details."""
	frappe.sendmail(
		recipients=[recipient],
		subject=subject,
		message=_("{0}. Open PyaarePets to see the details: {1}").format(subject, get_url(path)),
		reference_doctype=doc.doctype,
		reference_name=doc.name,
	)


def send_welcome(user: str, full_name: str, account_type: str) -> None:
	"""Queue the welcome email for a new account; sending never blocks or fails sign-up."""
	from pyaarepets.services.accounts import ROLE_PET_PARENT
	from pyaarepets.services.otp_email import outgoing_account_problem

	if problem := outgoing_account_problem():
		frappe.log_error(title="PyaarePets: welcome email not sent", message=problem)
		return
	template = WELCOME_PET_PARENT if account_type == ROLE_PET_PARENT else WELCOME_BUSINESS
	subject, message = render(template, {"first_name": full_name.split()[0]})
	frappe.sendmail(
		recipients=[user], subject=subject, message=message, reference_doctype="User", reference_name=user
	)
