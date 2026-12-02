"""Pet Parent account creation and lookup.

A Pet Parent is a standard Frappe **User** (Website User, role "Pet Parent") plus one linked
**Pet Parent** document. Passwords live on the User (Frappe default).
"""

import frappe
from frappe import _
from frappe.utils import now_datetime, validate_email_address

from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile

PET_PARENT_DOCTYPE = "Pet Parent"
ROLE_PET_PARENT = "Pet Parent"
ROLE_SERVICE_PROVIDER = "Service Provider"
ROLE_VERIFIER = "Verifier"
# Website (no Desk) roles for customers and businesses; Desk roles for PyaarePets staff.
# Support agents use ERPNext's standard "Support Team" role; super admins use "System Manager".
END_USER_ROLES = (ROLE_PET_PARENT, ROLE_SERVICE_PROVIDER)
STAFF_ROLES = (ROLE_VERIFIER,)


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


def split_name(full_name: str) -> tuple[str, str | None]:
	parts = full_name.split(None, 1)
	return parts[0], (parts[1] if len(parts) > 1 else None)


def require_login() -> str:
	"""The logged-in user, or a PermissionError for guests."""
	if frappe.session.user in (None, "Guest"):
		frappe.throw(_("Please log in to continue."), frappe.PermissionError)
	return frappe.session.user


def get_my_pet_parent():
	"""The logged-in user's Pet Parent document (raises for guests and non-Pet-Parent users)."""
	name = frappe.db.get_value(PET_PARENT_DOCTYPE, {"user": require_login()}, "name")
	if not name:
		frappe.throw(_("No Pet Parent profile found for this account."), frappe.DoesNotExistError)
	return frappe.get_doc(PET_PARENT_DOCTYPE, name)


def get_pet_parent_user(email: str) -> str | None:
	"""Return the enabled Pet Parent user for ``email``, or None if there is no Pet Parent account.

	Staff / System Users without a Pet Parent record can never log in through the Pet Parent OTP flow.
	"""
	user = frappe.db.get_value(PET_PARENT_DOCTYPE, {"email": email}, "user")
	if not user:
		return None

	row = frappe.db.get_value("User", user, ["name", "enabled", "user_type"], as_dict=True)
	if not row or not row.enabled:
		frappe.throw(_("This account is disabled. Please contact support."), frappe.AuthenticationError)
	if row.user_type != "Website User":
		frappe.throw(_("This account cannot log in here."), frappe.AuthenticationError)
	return row.name


def ensure_email_available(email: str) -> None:
	if frappe.db.exists("User", email):
		frappe.throw(_("An account with this email already exists. Please log in instead."))


def create_pet_parent(email: str, full_name: str, mobile_no: str) -> str:
	"""Create User + Pet Parent. The caller must have verified ``email`` via OTP."""
	email = clean_email(email)
	mobile_no = clean_mobile(mobile_no)
	full_name = " ".join((full_name or "").split())
	if not 2 <= len(full_name) <= 80:
		frappe.throw(_("Full name must be between 2 and 80 characters."))

	ensure_email_available(email)
	if frappe.db.exists(PET_PARENT_DOCTYPE, {"mobile_no": mobile_no}):
		frappe.throw(_("This mobile number is already used by another account."))

	first_name, last_name = split_name(full_name)
	user = frappe.new_doc("User")
	user.update(
		{
			"email": email,
			"first_name": first_name,
			"last_name": last_name,
			"send_welcome_email": 0,
			"user_type": "Website User",
		}
	)
	user.append("roles", {"role": ROLE_PET_PARENT})
	user.flags.no_welcome_mail = True
	user.insert(ignore_permissions=True)

	frappe.get_doc(
		{
			"doctype": PET_PARENT_DOCTYPE,
			"user": user.name,
			"full_name": full_name,
			"email": email,
			"email_verified": 1,
			"mobile_no": mobile_no,
			"mobile_verified": 0,
			"accepted_terms_on": now_datetime(),
		}
	).insert(ignore_permissions=True)

	return user.name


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
