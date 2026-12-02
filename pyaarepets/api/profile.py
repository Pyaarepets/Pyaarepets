"""Profile API for the logged-in Pet Parent (web and mobile)."""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit
from frappe.utils import now_datetime

from pyaarepets.services import accounts
from pyaarepets.services.guards import system_update

EDITABLE_FIELDS = (
	"full_name",
	"mobile_no",
	"preferred_language",
	"address",
	"city",
	"state",
	"pincode",
	"marketing_consent",
	"notify_reminders",
	"notify_enquiries",
)
PREFERENCE_FIELDS = ("marketing_consent", "notify_reminders", "notify_enquiries")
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
	"state",
	"pincode",
	"profile_image",
	"accepted_terms_on",
	"privacy_accepted_on",
	"marketing_consent",
	"marketing_consent_on",
	"notify_reminders",
	"notify_enquiries",
)
MIN_PASSWORD_LENGTH = 8
PILOT_CITIES = ("Surat",)


def serialize(doc) -> dict:
	data = {field: doc.get(field) for field in PUBLIC_FIELDS}
	data["email_verified"] = bool(doc.email_verified)
	data["mobile_verified"] = bool(doc.mobile_verified)
	for field in PREFERENCE_FIELDS:
		data[field] = bool(doc.get(field))
	data["onboarding_complete"] = bool(doc.privacy_accepted_on)
	data["business"] = frappe.db.get_value("Service Provider", {"user": doc.user}, "name")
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
	marketing_consent: bool | None = None,
	notify_reminders: bool | None = None,
	notify_enquiries: bool | None = None,
):
	"""Update the logged-in Pet Parent's editable fields and preferences.

	Email is the verified login and cannot change here.
	"""
	doc = accounts.get_my_pet_parent()
	values = {
		"full_name": full_name,
		"mobile_no": mobile_no,
		"preferred_language": preferred_language,
		"address": address,
		"city": city,
		"state": state,
		"pincode": pincode,
		"marketing_consent": marketing_consent,
		"notify_reminders": notify_reminders,
		"notify_enquiries": notify_enquiries,
	}
	changes = {k: v for k, v in values.items() if v is not None and k in EDITABLE_FIELDS}
	if changes:
		doc.update(changes)
		doc.save()  # DocType permissions + has_permission hook + controller validation
	return serialize(doc)


@frappe.whitelist(methods=["POST"])
def complete_onboarding(
	full_name: str, city: str, accept_terms: bool, accept_privacy: bool, marketing_consent: bool = False
):
	"""PP-01: name, city and consent. Required consents are never assumed; each is time-stamped."""
	doc = accounts.get_my_pet_parent()
	if not (accept_terms and accept_privacy):
		frappe.throw(_("Two agreements are needed to continue. Tick both required boxes."))
	if city not in PILOT_CITIES:
		frappe.throw(_("PyaarePets is piloting in {0}.").format(", ".join(PILOT_CITIES)))
	doc.update({"full_name": full_name, "city": city, "marketing_consent": int(bool(marketing_consent))})
	now = now_datetime()
	with system_update():
		doc.accepted_terms_on = now
		doc.privacy_accepted_on = now
		doc.save()
	return serialize(doc)


@frappe.whitelist(methods=["POST"])
def sign_out_everywhere():
	"""End every other session of the logged-in user (PP-16), using Frappe's session store."""
	from frappe.sessions import clear_sessions

	clear_sessions(accounts.require_login(), keep_current=True)
	return {"ok": True}


@frappe.whitelist(methods=["POST"])
@rate_limit(limit=10, seconds=10 * 60)
def set_password(new_password: str, current_password: str | None = None):
	"""Set or change the password on the Pet Parent's Frappe User (Frappe's default password store)."""
	from frappe.utils.password import check_password, update_password

	user = accounts.get_my_pet_parent().user  # only Pet Parents use this endpoint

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
