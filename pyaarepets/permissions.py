"""Record-level permissions: a Pet Parent can only see and edit their own Pet Parent record."""

import frappe

ADMIN_ROLES = ("System Manager",)
PET_PARENT_DOCTYPE = "Pet Parent"


def _is_admin(user: str) -> bool:
	return bool(set(ADMIN_ROLES) & set(frappe.get_roles(user)))


def pet_parent_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if _is_admin(user):
		return True
	return doc.user == user


def pet_parent_query_conditions(user=None):
	user = user or frappe.session.user
	if _is_admin(user):
		return ""
	return f"`tab{PET_PARENT_DOCTYPE}`.`user` = {frappe.db.escape(user)}"
