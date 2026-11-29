"""Account creation and lookup for PyaarePets end users (Pet Parents, Service Providers)."""

import frappe
from frappe import _
from frappe.utils import now_datetime, validate_email_address

PROFILE_DOCTYPE = "PyaarePets Profile"

ROLE_PET_PARENT = "Pet Parent"
ROLE_SERVICE_PROVIDER = "Service Provider"
ACCOUNT_TYPE_ROLES = {
	"Pet Parent": ROLE_PET_PARENT,
	"Service Provider": ROLE_SERVICE_PROVIDER,
}
END_USER_ROLES = tuple(ACCOUNT_TYPE_ROLES.values())

# Users who sign up with mobile only get an internal, non-routable login id.
# Using a random id (not the phone number) avoids leaking phone numbers via owner/modified_by fields.
PLACEHOLDER_EMAIL_DOMAIN = "users.pyaarepets.invalid"


def placeholder_email() -> str:
	return f"u-{frappe.generate_hash(length=12)}@{PLACEHOLDER_EMAIL_DOMAIN}"


def is_placeholder_email(email: str | None) -> bool:
	return bool(email) and email.endswith("@" + PLACEHOLDER_EMAIL_DOMAIN)


def clean_email(email: str | None) -> str | None:
	email = (email or "").strip().lower()
	if not email:
		return None
	if is_placeholder_email(email) or not validate_email_address(email):
		frappe.throw(_("Enter a valid email address."))
	return email


def split_name(full_name: str) -> tuple[str, str | None]:
	parts = full_name.split(None, 1)
	return parts[0], (parts[1] if len(parts) > 1 else None)


def get_user_for_mobile(mobile: str) -> str | None:
	"""Return the end-user account for a verified mobile, or None if there is no PyaarePets account.

	Only users with a PyaarePets Profile can log in by OTP. Staff/System Users never can,
	even if their User record has the same mobile number.
	"""
	user = frappe.db.get_value(PROFILE_DOCTYPE, {"mobile_no": mobile}, "user")
	if not user:
		return None

	row = frappe.db.get_value("User", user, ["name", "enabled", "user_type"], as_dict=True)
	if not row or not row.enabled:
		frappe.throw(_("This account is disabled. Please contact support."), frappe.AuthenticationError)
	if row.user_type != "Website User":
		frappe.throw(_("Mobile OTP login is not available for this account."), frappe.AuthenticationError)
	return row.name


def create_account(mobile: str, full_name: str, account_type: str, email: str | None = None) -> str:
	"""Create a Website User + PyaarePets Profile. Caller must have verified ``mobile`` via OTP."""
	if account_type not in ACCOUNT_TYPE_ROLES:
		frappe.throw(_("Choose an account type: Pet Parent or Service Provider."))

	full_name = " ".join((full_name or "").split())
	if not 2 <= len(full_name) <= 80:
		frappe.throw(_("Full name must be between 2 and 80 characters."))

	email = clean_email(email)
	if email and frappe.db.exists("User", email):
		frappe.throw(_("An account with this email already exists. Please log in instead."))

	if frappe.db.exists(PROFILE_DOCTYPE, {"mobile_no": mobile}):
		frappe.throw(_("An account with this mobile number already exists. Please log in instead."))

	if frappe.db.exists("User", {"mobile_no": mobile}):
		frappe.throw(_("This mobile number is linked to another account. Please contact support."))

	first_name, last_name = split_name(full_name)
	user = frappe.new_doc("User")
	user.update(
		{
			"email": email or placeholder_email(),
			"first_name": first_name,
			"last_name": last_name,
			"mobile_no": mobile,
			"send_welcome_email": 0,
			"user_type": "Website User",
		}
	)
	user.append("roles", {"role": ACCOUNT_TYPE_ROLES[account_type]})
	user.flags.no_welcome_mail = True
	user.insert(ignore_permissions=True)

	frappe.get_doc(
		{
			"doctype": PROFILE_DOCTYPE,
			"user": user.name,
			"account_type": account_type,
			"full_name": full_name,
			"mobile_no": mobile,
			"email": email,
			"city": "Surat",
			"accepted_terms_on": now_datetime(),
		}
	).insert(ignore_permissions=True)

	return user.name


def change_login_email(old_user: str, new_email: str) -> str:
	"""Rename the User to a real email so Frappe email/password and Google login work for it."""
	if frappe.db.exists("User", new_email):
		frappe.throw(_("This email is already linked to another account."))

	from frappe.model.rename_doc import rename_doc

	frappe.flags.pyaarepets_allow_identity_change = True
	try:
		# The end user cannot rename User records themselves; this server-side action is the
		# controlled exception, gated by the logged-in check in the profile API.
		new_user = rename_doc(
			doctype="User", old=old_user, new=new_email, ignore_permissions=True, show_alert=False
		)
	finally:
		frappe.flags.pyaarepets_allow_identity_change = False
	return new_user


def has_password(user: str) -> bool:
	auth = frappe.qb.Table("__Auth")
	rows = (
		frappe.qb.from_(auth)
		.select(auth.name)
		.where((auth.doctype == "User") & (auth.name == user) & (auth.fieldname == "password"))
		.limit(1)
		.run()
	)
	return bool(rows)
