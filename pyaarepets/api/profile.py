"""Profile API for the logged-in Pet Parent (web and mobile)."""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import accounts

EDITABLE_FIELDS = ("full_name", "mobile_no", "preferred_language", "address", "city", "pincode")
PUBLIC_FIELDS = (
	"name",
	"full_name",
	"email",
	"email_verified",
	"mobile_no",
	"mobile_verified",
	"preferred_language",
	"address",
	"city",
	"pincode",
	"profile_image",
)
MIN_PASSWORD_LENGTH = 8


def _require_login() -> str:
	if frappe.session.user in (None, "Guest"):
		frappe.throw(_("Please log in to continue."), frappe.PermissionError)
	return frappe.session.user


def _get_pet_parent(user: str):
	name = frappe.db.get_value(accounts.PET_PARENT_DOCTYPE, {"user": user}, "name")
	if not name:
		frappe.throw(_("No Pet Parent profile found for this account."), frappe.DoesNotExistError)
	return frappe.get_doc(accounts.PET_PARENT_DOCTYPE, name)


def serialize(doc) -> dict:
	data = {field: doc.get(field) for field in PUBLIC_FIELDS}
	data["email_verified"] = bool(doc.email_verified)
	data["mobile_verified"] = bool(doc.mobile_verified)
	has_password = accounts.has_password(doc.user)
	data["has_password"] = has_password
	data["login_methods"] = {
		"email_otp": True,
		"email_password": has_password,
		"google": True,
		"mobile_otp": False,  # coming soon (D-015)
	}
	return data


@frappe.whitelist(methods=["GET"])
def get_my_profile():
	user = _require_login()
	doc = _get_pet_parent(user)
	doc.check_permission("read")
	return serialize(doc)


@frappe.whitelist(methods=["POST", "PUT"])
def update_my_profile(
	full_name: str | None = None,
	mobile_no: str | None = None,
	preferred_language: str | None = None,
	address: str | None = None,
	city: str | None = None,
	pincode: str | None = None,
):
	"""Update the logged-in Pet Parent's editable fields. Email is the verified login and cannot change here."""
	user = _require_login()
	doc = _get_pet_parent(user)
	values = {
		"full_name": full_name,
		"mobile_no": mobile_no,
		"preferred_language": preferred_language,
		"address": address,
		"city": city,
		"pincode": pincode,
	}
	changes = {k: v for k, v in values.items() if v is not None and k in EDITABLE_FIELDS}
	if changes:
		doc.update(changes)
		doc.save()  # DocType permissions + has_permission hook + controller validation
	return serialize(doc)


@frappe.whitelist(methods=["POST"])
@rate_limit(limit=10, seconds=10 * 60)
def set_password(new_password: str, current_password: str | None = None):
	"""Set or change the password on the Pet Parent's Frappe User (Frappe's default password store)."""
	from frappe.utils.password import check_password, update_password

	user = _require_login()
	_get_pet_parent(user)  # only Pet Parents use this endpoint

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
