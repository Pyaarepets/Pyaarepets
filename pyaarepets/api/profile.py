"""Account and Pet Parent profile for the logged-in user (web and mobile)."""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import accounts

EDITABLE_FIELDS = (
	"full_name",
	"mobile_no",
	"preferred_language",
	"address",
	"city",
	"state",
	"pincode",
	"notify_reminders",
	"notify_enquiries",
)
PUBLIC_FIELDS = (
	"name",
	"email",
	"email_verified",
	"mobile_verified",
	"profile_image",
	*EDITABLE_FIELDS,
)
MIN_PASSWORD_LENGTH = 8


def serialize(doc) -> dict:
	data = {field: doc.get(field) for field in PUBLIC_FIELDS}
	for field in ("email_verified", "mobile_verified", "notify_reminders", "notify_enquiries"):
		data[field] = bool(doc.get(field))
	data["has_password"] = accounts.has_password(doc.user)
	return data


@frappe.whitelist(methods=["GET"])
def get_account():
	"""Who is logged in and which parts of the app they use."""
	user = accounts.require_login()
	roles = set(frappe.get_roles(user))
	return {
		"user": user,
		"full_name": frappe.db.get_value("User", user, "full_name"),
		"is_pet_parent": bool(frappe.db.exists("Pet Parent", {"user": user})),
		"is_provider": accounts.ROLE_SERVICE_PROVIDER in roles,
		"business": frappe.db.get_value("Service Provider", {"user": user}, "name"),
	}


@frappe.whitelist(methods=["GET"])
def get_my_profile():
	doc = accounts.get_my_pet_parent()
	doc.check_permission("read")
	return serialize(doc)


@frappe.whitelist(methods=["POST", "PUT"])
def update_my_profile(
	full_name: str | None = None,
	mobile_no: str | None = None,
	preferred_language: str | None = None,
	address: str | None = None,
	city: str | None = None,
	state: str | None = None,
	pincode: str | None = None,
	notify_reminders: bool | None = None,
	notify_enquiries: bool | None = None,
):
	"""Update the profile; the email is the verified login and can't change here."""
	doc = accounts.get_my_pet_parent()
	values = {
		"full_name": full_name,
		"mobile_no": mobile_no,
		"preferred_language": preferred_language,
		"address": address,
		"city": city,
		"state": state,
		"pincode": pincode,
		"notify_reminders": notify_reminders,
		"notify_enquiries": notify_enquiries,
	}
	changes = {k: v for k, v in values.items() if v is not None and k in EDITABLE_FIELDS}
	if changes:
		doc.update(changes)
		doc.save()  # DocType permissions + has_permission hook + controller validation
	return serialize(doc)


@frappe.whitelist(methods=["POST"])
def sign_out_everywhere():
	"""End the user's other sessions."""
	from frappe.sessions import clear_sessions

	clear_sessions(accounts.require_login(), keep_current=True)
	return {"ok": True}


@frappe.whitelist(methods=["POST"])
@rate_limit(limit=10, seconds=10 * 60)
def set_password(new_password: str, current_password: str | None = None):
	"""Set or change the password on the user's Frappe User."""
	from frappe.utils.password import check_password, update_password

	user = accounts.require_login()

	if not isinstance(new_password, str) or len(new_password) < MIN_PASSWORD_LENGTH:
		frappe.throw(_("Password must be at least {0} characters.").format(MIN_PASSWORD_LENGTH))

	if accounts.has_password(user):
		if not current_password:
			frappe.throw(_("Enter your current password."))
		check_password(user, current_password)  # raises AuthenticationError if wrong

	_validate_password_policy(new_password, user)
	update_password(user, new_password)
	return {"ok": True}


def _validate_password_policy(new_password: str, user: str) -> None:
	"""Apply Frappe's own password policy when it is enabled in System Settings."""
	if not frappe.db.get_single_value("System Settings", "enable_password_policy"):
		return
	from frappe.core.doctype.user.user import test_password_strength

	result = test_password_strength(new_password, user_data=(user,)) or {}
	feedback = result.get("feedback") or {}
	if not feedback.get("password_policy_validation_passed", True):
		frappe.throw(_("Please choose a stronger password."))
