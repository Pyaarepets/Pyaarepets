"""Accounts: a Frappe User with the Pet Parent role (plus a Pet Parent record) or the Service Provider role."""

import frappe
from frappe import _
from frappe.utils import validate_email_address

from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile

PET_PARENT_DOCTYPE = "Pet Parent"
ROLE_PET_PARENT = "Pet Parent"
ROLE_SERVICE_PROVIDER = "Service Provider"
ROLE_VERIFIER = "Verifier"
END_USER_ROLES = (ROLE_PET_PARENT, ROLE_SERVICE_PROVIDER)
STAFF_ROLES = (ROLE_VERIFIER,)
ACCOUNT_TYPES = END_USER_ROLES


def clean_email(email: object) -> str:
	email = (email if isinstance(email, str) else "").strip().lower()
	if not email or not validate_email_address(email):
		frappe.throw(_("Enter a valid email address."))
	return email


def clean_mobile(mobile_no: object) -> str:
	try:
		return normalize_indian_mobile(mobile_no)
	except InvalidMobileNumber as e:
		frappe.throw(_(str(e)))


def clean_full_name(full_name: object) -> str:
	full_name = " ".join(full_name.split()) if isinstance(full_name, str) else ""
	if not 2 <= len(full_name) <= 80:
		frappe.throw(_("Full name must be between 2 and 80 characters."))
	return full_name


def require_login() -> str:
	if frappe.session.user in (None, "Guest"):
		frappe.throw(_("Please log in to continue."), frappe.PermissionError)
	return frappe.session.user


def get_my_pet_parent():
	name = frappe.db.get_value(PET_PARENT_DOCTYPE, {"user": require_login()}, "name")
	if not name:
		frappe.throw(_("No Pet Parent profile found for this account."), frappe.DoesNotExistError)
	return frappe.get_doc(PET_PARENT_DOCTYPE, name)


def get_account_user(email: str) -> str | None:
	"""The enabled Pet Parent or Service Provider user for ``email``; staff accounts can't log in here."""
	row = frappe.db.get_value("User", email, ["name", "enabled", "user_type"], as_dict=True)
	if not row or not set(END_USER_ROLES) & set(frappe.get_roles(row.name)):
		return None
	if not row.enabled:
		frappe.throw(_("This account is disabled. Please contact support."), frappe.AuthenticationError)
	if row.user_type != "Website User":
		frappe.throw(_("This account cannot log in here."), frappe.AuthenticationError)
	return row.name


def ensure_email_available(email: str) -> None:
	if not frappe.db.exists("User", email):
		return
	roles = frappe.get_roles(email)
	if ROLE_SERVICE_PROVIDER in roles:
		frappe.throw(_("This email is already registered as a business. Please log in instead."))
	if ROLE_PET_PARENT in roles:
		frappe.throw(_("This email is already registered as a Pet Parent. Please log in instead."))
	frappe.throw(_("This email is already registered. Please log in or use another email."))


def ensure_mobile_available(mobile_no: str, user: str | None = None) -> None:
	"""One mobile number per person, across Pet Parents and business accounts."""
	taken = frappe.db.exists(PET_PARENT_DOCTYPE, {"mobile_no": mobile_no, "user": ("!=", user or "")})
	taken = taken or frappe.db.exists("User", {"mobile_no": mobile_no, "name": ("!=", user or "")})
	if taken:
		frappe.throw(
			_("This mobile number is already registered with another account."), frappe.UniqueValidationError
		)


def create_account(email: str, full_name: str, mobile_no: str, account_type: str, login=None) -> str:
	"""Create the User for an email verified by OTP, then their Pet Parent record if they own pets.

	``login(user)`` starts the new user's session first, so the Pet Parent is created with their own
	permissions (sign-up). Without it the current user's permissions apply (staff, tests).
	"""
	if account_type not in ACCOUNT_TYPES:
		frappe.throw(_("Choose Pet Parent or Business."))
	email, full_name, mobile_no = clean_email(email), clean_full_name(full_name), clean_mobile(mobile_no)
	ensure_email_available(email)
	ensure_mobile_available(mobile_no)

	first_name, _sep, last_name = full_name.partition(" ")
	user = frappe.get_doc(
		{
			"doctype": "User",
			"email": email,
			"first_name": first_name,
			"last_name": last_name or None,
			"mobile_no": mobile_no,
			"user_type": "Website User",
			"send_welcome_email": 0,
			"roles": [{"role": account_type}],
		}
	)
	# A visitor has no permissions yet; Frappe's own sign-up creates the User the same way.
	user.flags.ignore_permissions = True
	user.flags.no_welcome_mail = True
	user.insert()
	if login:
		login(user.name)

	if account_type == ROLE_PET_PARENT:
		frappe.get_doc(
			{
				"doctype": PET_PARENT_DOCTYPE,
				"user": user.name,
				"full_name": full_name,
				"email": email,
				"email_verified": 1,
				"mobile_no": mobile_no,
			}
		).insert()
	return user.name


def add_business_role(user: str) -> None:
	"""Let an existing Pet Parent list a business; users can't edit their own roles, so this is privileged."""
	if ROLE_SERVICE_PROVIDER in frappe.get_roles(user):
		return
	doc = frappe.get_doc("User", user)
	doc.flags.ignore_permissions = True
	doc.add_roles(ROLE_SERVICE_PROVIDER)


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
