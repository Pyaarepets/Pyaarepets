"""Authentication API shared by the Next.js web app and the React Native app (D-009).

Signup is mobile number + OTP only. Login options:
- mobile + OTP            -> this module (send_otp, verify_otp)
- email + password        -> Frappe built-in: POST /api/method/login {usr, pwd}
- Google                  -> Frappe built-in Social Login Key; auth URL from get_social_login_providers()
- logout                  -> Frappe built-in: POST /api/method/logout

The guest endpoints here are approved in docs/15_DECISION_LOG.md (D-013) and are rate limited.
"""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import accounts, otp_service, signup_ticket
from pyaarepets.services import session as session_service
from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile


def _mobile_or_throw(mobile_no: str) -> str:
	try:
		return normalize_indian_mobile(mobile_no)
	except InvalidMobileNumber as e:
		frappe.throw(_(str(e)))


@frappe.whitelist(allow_guest=True, methods=["POST"])
@rate_limit(limit=10, seconds=10 * 60)
def send_otp(mobile_no: str):
	"""Send a 6-digit OTP to an Indian mobile number. Same response whether or not an account exists."""
	mobile = _mobile_or_throw(mobile_no)
	info = otp_service.issue_otp(mobile)
	return {"sent": True, "mobile_no": mobile, **info}


@frappe.whitelist(allow_guest=True, methods=["POST"])
@rate_limit(limit=20, seconds=10 * 60)
def verify_otp(mobile_no: str, otp: str):
	"""Verify the OTP.

	- Existing account  -> starts a Frappe session, returns ``{"status": "logged_in"}``.
	- No account yet    -> returns ``{"status": "signup_required", "signup_token": ...}``;
	  finish with ``complete_signup``.
	"""
	mobile = _mobile_or_throw(mobile_no)

	if not otp_service.verify_otp(mobile, otp):
		frappe.throw(_("Incorrect or expired OTP. Please try again."), frappe.AuthenticationError)

	user = accounts.get_user_for_mobile(mobile)
	if user:
		session_service.start_session(user)
		return {"status": "logged_in", "user": user}

	return {
		"status": "signup_required",
		"signup_token": signup_ticket.create(mobile),
		"expires_in": signup_ticket.SIGNUP_TICKET_TTL_SECONDS,
		"mobile_no": mobile,
	}


@frappe.whitelist(allow_guest=True, methods=["POST"])
@rate_limit(limit=10, seconds=10 * 60)
def complete_signup(
	signup_token: str,
	full_name: str,
	account_type: str,
	email: str | None = None,
	accept_terms: int | str = 0,
):
	"""Create the account for a mobile number verified by ``verify_otp`` and log the user in."""
	if str(accept_terms) not in ("1", "true", "True"):
		frappe.throw(_("Please accept the Terms and Privacy Policy to continue."))

	mobile = signup_ticket.peek(signup_token)
	if not mobile:
		frappe.throw(
			_("Your verification has expired. Please verify your mobile number again."),
			frappe.AuthenticationError,
		)

	user = accounts.create_account(mobile, full_name, account_type, email)
	signup_ticket.consume(signup_token)
	session_service.start_session(user)
	return {"status": "logged_in", "user": user}


def _safe_redirect(redirect_to: str | None) -> str:
	"""Only same-site relative paths, to avoid open redirects."""
	if not redirect_to or not redirect_to.startswith("/") or redirect_to.startswith("//") or "\\" in redirect_to:
		return "/profile"
	return redirect_to


@frappe.whitelist(allow_guest=True, methods=["GET"])
@rate_limit(limit=60, seconds=10 * 60)
def get_social_login_providers(redirect_to: str | None = None):
	"""Enabled Frappe Social Login Keys (e.g. Google) with ready-to-use authorize URLs.

	Uses Frappe's own OAuth flow: the callback is
	/api/method/frappe.integrations.oauth2_logins.login_via_google, which logs the user in
	and redirects to ``redirect_to``. Only existing accounts can log in this way, because
	signup is mobile + OTP only (Website Settings > Disable Signup is set on install).
	"""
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
