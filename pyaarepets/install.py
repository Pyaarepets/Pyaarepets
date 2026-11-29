"""Install/migrate hooks."""

import frappe

from pyaarepets.services.accounts import END_USER_ROLES


def ensure_roles() -> None:
	for role in END_USER_ROLES:
		if not frappe.db.exists("Role", role):
			frappe.get_doc({"doctype": "Role", "role_name": role, "desk_access": 0}).insert(
				ignore_permissions=True
			)


def before_install() -> None:
	ensure_roles()


def after_install() -> None:
	ensure_roles()
	# Pet Parent signup happens only through the PyaarePets email-OTP flow. Disable Frappe's
	# website/OAuth self-signup so nobody can create an account by another route. Existing users
	# can still log in with email/password or Google.
	frappe.db.set_single_value("Website Settings", "disable_signup", 1)


def after_migrate() -> None:
	ensure_roles()
