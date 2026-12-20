"""Accounts: a Frappe User with the Pet Parent role (plus a Pet Parent record) or the Service Provider role."""

import frappe
from frappe import _
from frappe.utils import validate_email_address

from pyaarepets.services import emails
from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile
from pyaarepets.utils.validation import is_valid_pincode

MIN_PASSWORD_LENGTH = 8

PET_PARENT_DOCTYPE = "Pet Parent"
ROLE_PET_PARENT = "Pet Parent"
ROLE_SERVICE_PROVIDER = "Service Provider"
ROLE_VERIFIER = "Verifier"
END_USER_ROLES = (ROLE_PET_PARENT, ROLE_SERVICE_PROVIDER)
STAFF_ROLES = (ROLE_VERIFIER,)
ACCOUNT_TYPES = END_USER_ROLES
CONTACT_FIELDS = ("mobile_no", "address", "city", "state", "pincode")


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


def clean_contact(values: dict, user: str | None = None) -> dict:
	"""Optional mobile and address, trimmed: a mobile must be a valid, unused Indian number, a pincode 6 digits."""
	contact = {field: str(values.get(field) or "").strip() or None for field in CONTACT_FIELDS}
	if contact["mobile_no"]:
		contact["mobile_no"] = clean_mobile(contact["mobile_no"])
		ensure_mobile_available(contact["mobile_no"], user)
	if contact["pincode"] and not is_valid_pincode(contact["pincode"]):
		frappe.throw(_("Enter a valid 6-digit pincode."), title=_("Invalid Pincode"))
	if contact["address"] and len(contact["address"]) > 500:
		frappe.throw(_("Address must be 500 characters or fewer."))
	return contact


def clean_full_name(full_name: object) -> str:
	full_name = " ".join(full_name.split()) if isinstance(full_name, str) else ""
	if not 2 <= len(full_name) <= 80:
		frappe.throw(_("Full name must be between 2 and 80 characters."))
	return full_name


def clean_password(password: object, user: str | None = None) -> str:
	"""At least 8 characters, plus Frappe's password policy when it is enabled in System Settings."""
	if not isinstance(password, str) or len(password) < MIN_PASSWORD_LENGTH:
		frappe.throw(_("Password must be at least {0} characters.").format(MIN_PASSWORD_LENGTH))
	if frappe.db.get_single_value("System Settings", "enable_password_policy"):
		from frappe.core.doctype.user.user import test_password_strength

		feedback = (test_password_strength(password, user_data=(user,) if user else None) or {}).get(
			"feedback"
		) or {}
		if not feedback.get("password_policy_validation_passed", True):
			frappe.throw(_("Please choose a stronger password. Use a mix of letters, numbers and symbols."))
	return password


def require_login() -> str:
	if frappe.session.user in (None, "Guest"):
		frappe.throw(_("Please log in to continue."), frappe.PermissionError)
	return frappe.session.user


def delete_pet_parent(doc, method=None):
	"""User on_trash: deleting a user deletes their Pet Parent profile and all their pet data."""
	if name := frappe.db.get_value("Pet Parent", {"user": doc.name}, "name"):
		frappe.delete_doc("Pet Parent", name)


DELETION_REQUEST = "Personal Data Deletion Request"


def request_deletion(user: str) -> str:
	"""Deactivate ``user`` now and file Frappe's Personal Data Deletion Request for staff to complete in Desk.

	Frappe emails the person a confirmation link and System Managers are notified in the app. The request
	and the User are written with ignore_permissions: only System Managers may create the request, and
	nobody may disable their own User.
	"""
	from frappe.sessions import clear_sessions

	from pyaarepets.services.notifications import notify_admins

	if frappe.db.get_value("User", user, "user_type") != "Website User":
		frappe.throw(_("Staff accounts are closed by an administrator in Desk."), frappe.PermissionError)
	name = frappe.db.get_value(DELETION_REQUEST, {"email": user, "status": ("!=", "Deleted")}, "name")
	if not name:
		request = frappe.get_doc({"doctype": DELETION_REQUEST, "email": user})
		try:
			request.insert(ignore_permissions=True)
		except frappe.OutgoingEmailError:
			frappe.log_error(title="PyaarePets account deletion: confirmation email not sent")
			frappe.throw(
				_("We couldn't send the confirmation email. Please try again later or contact support.")
			)
		name = request.name
		notify_admins(_("{0} asked to delete their account").format(user), request)
	account = frappe.get_doc("User", user)
	account.enabled = 0
	account.save(ignore_permissions=True)
	clear_sessions(user=user, force=True)
	return name


def complete_deletion(doc, method=None):
	"""Personal Data Deletion Request on_change: once staff delete the data (the User is renamed by then),
	delete the Pet Parent profile with its pets, records and chats, and take the business listing down."""
	if doc.status != "Deleted":
		return
	if parent := frappe.db.get_value(PET_PARENT_DOCTYPE, {"user": doc.name}, "name"):
		frappe.delete_doc(PET_PARENT_DOCTYPE, parent)
	for provider in frappe.get_all("Service Provider", filters={"user": doc.name}, pluck="name"):
		frappe.db.set_value("Service Provider", provider, {"status": "Suspended", "accepting_enquiries": 0})


def get_my_pet_parent():
	name = frappe.db.get_value(PET_PARENT_DOCTYPE, {"user": require_login()}, "name")
	if not name:
		frappe.throw(_("This page is for Pet Parent accounts."), frappe.DoesNotExistError)
	return frappe.get_doc(PET_PARENT_DOCTYPE, name)


def get_account_user(email: str) -> str | None:
	"""The enabled Pet Parent or Service Provider user for ``email``; staff accounts can't log in here."""
	row = frappe.db.get_value("User", email, ["name", "enabled", "user_type"], as_dict=True)
	if not row or not set(END_USER_ROLES) & set(frappe.get_roles(row.name)):
		return None
	if not row.enabled:
		frappe.throw(_("This account is disabled. Please contact support."), frappe.AuthenticationError)
	if row.user_type != "Website User":
		frappe.throw(_("This account can't log in here. Please contact support."), frappe.AuthenticationError)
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


def create_account(
	email: str, full_name: str, account_type: str, password: str, login=None, contact: dict | None = None
) -> str:
	"""Create the User for an email verified by code, then set up their account.

	``login(user)`` starts the new user's session first, so the Pet Parent is created with their own
	permissions (sign-up). Without it the current user's permissions apply (staff, tests). The optional
	``contact`` (mobile and address) is checked before the User exists, so a bad value creates nothing.
	"""
	ensure_account_type(account_type)
	email, full_name = clean_email(email), clean_full_name(full_name)
	password = clean_password(password, email)
	ensure_email_available(email)
	contact = clean_contact(contact or {}) if account_type == ROLE_PET_PARENT else {}

	first_name, _sep, last_name = full_name.partition(" ")
	user = frappe.get_doc(
		{
			"doctype": "User",
			"email": email,
			"first_name": first_name,
			"last_name": last_name or None,
			"user_type": "Website User",
			"send_welcome_email": 0,
			"new_password": password,
		}
	)
	# A visitor has no permissions yet; Frappe's own sign-up creates the User the same way.
	user.flags.ignore_permissions = True
	user.flags.no_welcome_mail = True
	user.insert()
	if login:
		login(user.name)
	setup_account(user.name, full_name, account_type, contact)
	return user.name


def setup_account(user: str, full_name: str, account_type: str, contact: dict | None = None) -> None:
	"""Give a new user their account type: the role, plus a Pet Parent record (with any contact) if they own pets."""
	ensure_account_type(account_type)
	if set(END_USER_ROLES) & set(frappe.get_roles(user)):
		frappe.throw(_("Your account is already set up."))
	full_name = clean_full_name(full_name)
	add_role(user, account_type)
	if account_type == ROLE_PET_PARENT:
		frappe.get_doc(
			{
				"doctype": PET_PARENT_DOCTYPE,
				"user": user,
				"full_name": full_name,
				"email": user,
				"email_verified": 1,
				**{field: value for field, value in (contact or {}).items() if value},
			}
		).insert()
	emails.send_welcome(user, full_name, account_type)


def ensure_account_type(account_type: str) -> None:
	if account_type not in ACCOUNT_TYPES:
		frappe.throw(_("Choose Pet Parent or Business."))


def add_role(user: str, role: str) -> None:
	"""Grant a Pet Parent or Service Provider role; users can't edit their own roles, so this is privileged."""
	if role not in END_USER_ROLES or role in frappe.get_roles(user):
		return
	doc = frappe.get_doc("User", user)
	doc.flags.ignore_permissions = True
	doc.add_roles(role)
