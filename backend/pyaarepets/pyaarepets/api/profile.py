"""Profile API for the logged-in PyaarePets user (web and mobile)."""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import accounts
from pyaarepets.services import session as session_service

EDITABLE_FIELDS = ("full_name", "city", "address", "pincode", "preferred_language")
PUBLIC_FIELDS = (
	"account_type",
	"full_name",
	"mobile_no",
	"email",
	"city",
	"address",
	"pincode",
	"preferred_language",
	"profile_image",
)
MIN_PASSWORD_LENGTH = 8


def _require_login() -> str:
	if frappe.session.user in (None, "Guest"):
		frappe.throw(_("Please log in to continue."), frappe.PermissionError)
	return frappe.session.user


def _get_profile(user: str):
	name = frappe.db.get_value(accounts.PROFILE_DOCTYPE, {"user": user}, "name")
	if not name:
		frappe.throw(_("No PyaarePets profile found for this account."), frappe.DoesNotExistError)
	return frappe.get_doc(accounts.PROFILE_DOCTYPE, name)


def serialize(profile) -> dict:
	data = {field: profile.get(field) for field in PUBLIC_FIELDS}
	has_email = bool(profile.email) and not accounts.is_placeholder_email(profile.user)
	has_password = accounts.has_password(profile.user)
	data["login_methods"] = {
		"mobile_otp": True,
		"email_password": has_email and has_password,
		"google": has_email,
	}
	data["has_password"] = has_password
	return data


@frappe.whitelist(methods=["GET"])
def get_my_profile():
	user = _require_login()
	profile = _get_profile(user)
	profile.check_permission("read")
	return serialize(profile)


@frappe.whitelist(methods=["POST", "PUT"])
def update_my_profile(
	full_name: str | None = None,
	city: str | None = None,
	address: str | None = None,
	pincode: str | None = None,
	preferred_language: str | None = None,
	email: str | None = None,
):
	"""Update editable fields. Setting ``email`` also makes it the login email
	(enables Frappe email/password login and Google login for this account)."""
	user = _require_login()
	profile = _get_profile(user)

	values = {
		"full_name": full_name,
		"city": city,
		"address": address,
		"pincode": pincode,
		"preferred_language": preferred_language,
	}
	changes = {k: v for k, v in values.items() if v is not None and k in EDITABLE_FIELDS}
	if changes:
		profile.update(changes)
		profile.save()  # enforces DocType + has_permission checks

	if email is not None:
		new_email = accounts.clean_email(email)
		if not new_email:
			frappe.throw(_("Email cannot be empty."))
		if new_email != profile.user:
			new_user = accounts.change_login_email(profile.user, new_email)
			profile = _get_profile(new_user)
			profile.db_set("email", new_email)
			frappe.db.commit()  # rename must persist before the session is re-issued
			# The User was renamed, so re-issue the session for the new user id.
			session_service.start_session(new_user)

	return serialize(profile)


@frappe.whitelist(methods=["POST"])
@rate_limit(limit=10, seconds=10 * 60)
def set_password(new_password: str, current_password: str | None = None):
	"""Set or change the password used with Frappe's email/password login."""
	from frappe.utils.password import check_password, update_password

	user = _require_login()
	if accounts.is_placeholder_email(user):
		frappe.throw(_("Add your email address first. Password login uses your email."))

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
