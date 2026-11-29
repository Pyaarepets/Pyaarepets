"""Install/migrate hooks."""

import frappe

from pyaarepets.services.accounts import END_USER_ROLES


def ensure_roles() -> None:
	for role in END_USER_ROLES:
		if not frappe.db.exists("Role", role):
			frappe.get_doc({"doctype": "Role", "role_name": role, "desk_access": 0}).insert(
				ignore_permissions=True
			)


def hide_erpnext_email_footer() -> None:
	"""Emails are PyaarePets-branded: turn off Frappe's standard footer ("Sent via ERPNext").

	Uses Frappe's own System Settings > Disable Standard Email Footer. Frappe reads it from
	defaults (System Settings copies its fields there on save), so both are set.
	"""
	frappe.db.set_single_value("System Settings", "disable_standard_email_footer", 1)
	frappe.db.set_default("disable_standard_email_footer", 1)


def before_install() -> None:
	ensure_roles()


def after_install() -> None:
	ensure_roles()
	# Pet Parent signup happens only through the PyaarePets email-OTP flow. Disable Frappe's
	# website/OAuth self-signup so nobody can create an account by another route. Existing users
	# can still log in with email/password or Google.
	frappe.db.set_single_value("Website Settings", "disable_signup", 1)
	hide_erpnext_email_footer()


def after_migrate() -> None:
	ensure_roles()
	hide_erpnext_email_footer()
