"""Record-level permissions: DocPerm decides the roles, these hooks narrow to each user's own records.

New records without an owner are allowed here; their ``before_insert`` sets the current user as owner.
"""

import frappe

ADMIN_ROLES = frozenset({"System Manager"})
PROVIDER_STAFF_ROLES = ADMIN_ROLES | {"Verifier", "Support Team"}


def _has_any_role(user: str, roles: frozenset[str]) -> bool:
	return bool(roles & set(frappe.get_roles(user)))


def has_app_permission() -> bool:
	"""The PyaarePets app on the desk's Apps screen: platform staff only."""
	return _has_any_role(frappe.session.user, PROVIDER_STAFF_ROLES)


def _pet_parent_of(user: str) -> str | None:
	return frappe.db.get_value("Pet Parent", {"user": user}, "name")


def _owner_pet_parent(doc) -> str | None:
	if doc.get("pet_parent"):
		return doc.pet_parent
	if doc.get("pet"):
		return frappe.db.get_value("Pet", doc.pet, "pet_parent")
	return None


def _my_pet_parent_sql(user: str) -> str:
	return f"(select `name` from `tabPet Parent` where `user` = {frappe.db.escape(user)})"


# Pet Parent


def pet_parent_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	return _has_any_role(user, ADMIN_ROLES) or doc.user == user


def pet_parent_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return ""
	return f"`tabPet Parent`.`user` = {frappe.db.escape(user)}"


# Pet, Pet Health Record, Pet Reminder, Pet Passport Share


def pet_record_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return True
	mine = _pet_parent_of(user)
	owner = _owner_pet_parent(doc)
	return bool(mine) and (owner == mine if owner else doc.is_new())


def pet_record_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return ""
	return f"`tab{doctype}`.`pet_parent` = {_my_pet_parent_sql(user)}"


# Service Provider


def service_provider_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if _has_any_role(user, PROVIDER_STAFF_ROLES):
		return True
	return doc.user == user if doc.get("user") else doc.is_new()


def service_provider_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if _has_any_role(user, PROVIDER_STAFF_ROLES):
		return ""
	return f"`tabService Provider`.`user` = {frappe.db.escape(user)}"


# Service Enquiry: the sending Pet Parent and the receiving provider


def service_enquiry_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return True
	provider_user = doc.get("provider_user") or frappe.db.get_value(
		"Service Provider", doc.service_provider, "user"
	)
	if provider_user == user:
		return True
	mine = _pet_parent_of(user)
	return bool(mine) and _owner_pet_parent(doc) == mine


def service_enquiry_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return ""
	return (
		f"(`tabService Enquiry`.`provider_user` = {frappe.db.escape(user)}"
		f" or `tabService Enquiry`.`pet_parent` = {_my_pet_parent_sql(user)})"
	)


# Chat and Chat Message: only the two participants


def _my_chats_sql(user: str) -> str:
	user = frappe.db.escape(user)
	return f"(select `name` from `tabChat` where `parent_user` = {user} or `provider_user` = {user})"


def chat_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return True
	if doc.get("parent_user"):
		return user in (doc.parent_user, doc.provider_user)
	return doc.is_new() and (not doc.get("pet_parent") or doc.pet_parent == _pet_parent_of(user))


def chat_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return ""
	user = frappe.db.escape(user)
	return f"(`tabChat`.`parent_user` = {user} or `tabChat`.`provider_user` = {user})"


def chat_message_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return True
	participants = (
		frappe.db.get_value("Chat", doc.chat, ["parent_user", "provider_user"]) if doc.chat else None
	)
	return bool(participants) and user in participants


def chat_message_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return ""
	return f"`tabChat Message`.`chat` in {_my_chats_sql(user)}"


# Push Subscription: each user's own browsers


def push_subscription_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	return _has_any_role(user, ADMIN_ROLES) or doc.user == user or (doc.is_new() and not doc.user)


def push_subscription_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if _has_any_role(user, ADMIN_ROLES):
		return ""
	return f"`tabPush Subscription`.`user` = {frappe.db.escape(user)}"


# Issue (ERPNext): website users see only the cases they raised; staff keep their DocPerms


def _is_website_user(user: str) -> bool:
	return frappe.db.get_value("User", user, "user_type") == "Website User"


def issue_has_permission(doc, ptype=None, user=None):
	user = user or frappe.session.user
	if not _is_website_user(user):
		return True
	return doc.raised_by == user if doc.get("raised_by") else doc.is_new()


def issue_query_conditions(user=None, doctype=None):
	user = user or frappe.session.user
	if not _is_website_user(user):
		return ""
	return f"`tabIssue`.`raised_by` = {frappe.db.escape(user)}"


# Dashboard, Number Card, Dashboard Chart: this app's admin dashboard is for System Managers only


def admin_dashboard_has_permission(doc, ptype=None, user=None):
	if doc.get("module") not in frappe.get_module_list("pyaarepets"):
		return True
	return _has_any_role(user or frappe.session.user, ADMIN_ROLES)
