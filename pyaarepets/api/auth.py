"""Sign-up and login for Pet Parents and businesses (web and mobile).

Sign-up: email + 6-digit code, then name, mobile and account type.
Login: email + code here; email + password, Google and logout use Frappe's own endpoints.
Guest endpoints are rate limited and reviewed (D-013).
"""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import accounts, otp_email, otp_service, signup_ticket
from pyaarepets.services import session as session_service


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=10, seconds=10 * 60)
def send_otp(email: str, purpose: str = "login"):
	"""Email a 6-digit code: ``signup`` needs a new email, ``login`` an existing account."""
	email = accounts.clean_email(email)
	if purpose not in otp_service.PURPOSES:
		frappe.throw(_("Invalid request."))

	if purpose == "signup":
		accounts.ensure_email_available(email)
	elif not accounts.get_account_user(email):
		frappe.throw(_("No account found for this email. Please sign up first."), frappe.DoesNotExistError)

	info = otp_service.issue_otp(email, purpose, otp_email.send_otp_email)
	return {"sent": True, "email": email, "purpose": purpose, **info}


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=20, seconds=10 * 60)
def verify_otp(email: str, otp: str):
	"""Check the code: logs in, or returns a ``signup_token`` for ``complete_signup``."""
	email = accounts.clean_email(email)
	purpose = otp_service.verify_otp(email, otp)
	if not purpose:
		frappe.throw(_("Incorrect or expired code. Please try again."), frappe.AuthenticationError)

	if purpose == "login":
		user = accounts.get_account_user(email)
		if not user:
			frappe.throw(_("No account found for this email."), frappe.AuthenticationError)
		session_service.start_session(user)
		return {"status": "logged_in", "user": user}

	return {
		"status": "signup_required",
		"signup_token": signup_ticket.create(email),
		"expires_in": signup_ticket.SIGNUP_TICKET_TTL_SECONDS,
		"email": email,
	}


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=10, seconds=10 * 60)
def complete_signup(
	signup_token: str, full_name: str, mobile_no: str, account_type: str = accounts.ROLE_PET_PARENT
):
	"""Create the account for the email verified by ``verify_otp`` and log in."""
	email = signup_ticket.peek(signup_token)
	if not email:
		frappe.throw(
			_("Your verification has expired. Please verify your email again."), frappe.AuthenticationError
		)

	user = accounts.create_account(
		email, full_name, mobile_no, account_type, login=session_service.start_session
	)
	signup_ticket.consume(signup_token)
	return {"status": "logged_in", "user": user}


def _safe_redirect(redirect_to: str | None) -> str:
	"""Same-site relative paths only (no open redirects)."""
	if (
		not redirect_to
		or not redirect_to.startswith("/")
		or redirect_to.startswith("//")
		or "\\" in redirect_to
	):
		return "/home"
	return redirect_to


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=60, seconds=10 * 60)
def get_social_login_providers(redirect_to: str | None = None):
	"""Enabled Social Login Keys (e.g. Google) with their authorize URLs (Frappe's OAuth flow)."""
	from frappe.utils.oauth import get_oauth2_authorize_url
	from frappe.utils.password import get_decrypted_password

	redirect_to = _safe_redirect(redirect_to)
	providers = []
	for key in frappe.get_all(
		"Social Login Key",
		filters={"enable_social_login": 1},
		fields=["name", "provider_name", "client_id", "base_url"],
	):
		if not (key.client_id and key.base_url):
			continue
		if not get_decrypted_password("Social Login Key", key.name, "client_secret", raise_exception=False):
			continue
		providers.append(
			{
				"name": key.name,
				"label": key.provider_name,
				"auth_url": get_oauth2_authorize_url(key.name, redirect_to),
			}
		)
	return providers
