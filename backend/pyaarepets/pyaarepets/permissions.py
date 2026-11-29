"""Record-level permissions: end users can only see and edit their own PyaarePets Profile."""

import frappe

ADMIN_ROLES = ("System Manager",)
PROFILE_DOCTYPE = "PyaarePets Profile"


def _is_admin(user: str) -> bool:
	return bool(set(ADMIN_ROLES) & set(frappe.get_roles(user)))


def profile_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if _is_admin(user):
		return True
	return doc.user == user


def profile_query_conditions(user=None):
	user = user or frappe.session.user
	if _is_admin(user):
		return ""
	return f"`tab{PROFILE_DOCTYPE}`.`user` = {frappe.db.escape(user)}"
