"""Sign-up and password reset for Pet Parents and businesses (web and mobile).

Sign-up: email + 6-digit code, then account type, name and password.
Reset: email + 6-digit code, then Frappe's own ``update_password`` with the returned key.
Login (email + password, Google) and logout use Frappe's own endpoints; ``account_exists`` explains a failed login
and ``login_via_google`` sends Google sign-in failures back to the Log in page.
Guest endpoints are rate limited and reviewed (D-013).
"""

from urllib.parse import parse_qs, urlparse

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import accounts, otp_email, otp_service, signup_ticket
from pyaarepets.services import session as session_service


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=10, seconds=10 * 60)
def send_otp(email: str, purpose: str = "signup"):
	"""Email a 6-digit code: ``signup`` needs a new email, ``reset`` an existing account."""
	email = accounts.clean_email(email)
	if purpose not in otp_service.PURPOSES:
		frappe.throw(_("Something went wrong with this request. Please refresh the page and try again."))

	if purpose == "signup":
		accounts.ensure_email_available(email)
	elif not accounts.get_account_user(email):
		frappe.throw(_("No account found for this email. Please sign up first."), frappe.DoesNotExistError)

	info = otp_service.issue_otp(email, purpose, otp_email.send_otp_email)
	return {"sent": True, "email": email, "purpose": purpose, **info}


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=20, seconds=10 * 60)
def verify_otp(email: str, otp: str):
	"""Check the code: returns a ``signup_token`` for ``complete_signup`` or a password reset key."""
	email = accounts.clean_email(email)
	purpose = otp_service.verify_otp(email, otp)
	if not purpose:
		frappe.throw(_("Incorrect or expired code. Please try again."), frappe.AuthenticationError)

	if purpose == "reset":
		return {"status": "reset_allowed", "reset_key": _reset_key(email)}

	return {
		"status": "signup_required",
		"signup_token": signup_ticket.create(email),
		"expires_in": signup_ticket.SIGNUP_TICKET_TTL_SECONDS,
		"email": email,
	}


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=10, seconds=10 * 60)
def complete_signup(
	signup_token: str,
	full_name: str,
	password: str,
	account_type: str,
	mobile_no: str | None = None,
	address: str | None = None,
	city: str | None = None,
	state: str | None = None,
	pincode: str | None = None,
):
	"""Create the account for the email verified by ``verify_otp`` and log in; mobile and address are optional."""
	email = signup_ticket.peek(signup_token)
	if not email:
		frappe.throw(
			_("Your verification has expired. Please verify your email again."), frappe.AuthenticationError
		)

	contact = {"mobile_no": mobile_no, "address": address, "city": city, "state": state, "pincode": pincode}
	user = accounts.create_account(
		email, full_name, account_type, password, login=session_service.start_session, contact=contact
	)
	signup_ticket.consume(signup_token)
	return {"status": "logged_in", "user": user}


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=20, seconds=10 * 60)
def account_exists(email: str) -> dict:
	"""Whether an account uses this email, so a failed login can say "no account" instead of "wrong password"."""
	return {"exists": bool(frappe.db.exists("User", accounts.clean_email(email)))}


def _reset_key(email: str) -> str:
	"""A Frappe password reset key for the account (same key as Frappe's reset link, never emailed)."""
	user = accounts.get_account_user(email)
	if not user:
		frappe.throw(_("No account found for this email. Please sign up first."), frappe.AuthenticationError)
	link = frappe.get_doc("User", user)._reset_password(send_email=False)
	return parse_qs(urlparse(link).query)["key"][0]


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
def login_via_google(code: str | None = None, state: str | None = None):
	"""Frappe's Google sign-in (same redirect URI); any failure returns to our Log in page with a reason.

	Frappe shows its own error pages here, and a reused code (a refresh) raises a server error.
	"""
	from frappe.integrations.oauth2_logins import decoder_compat
	from frappe.utils.oauth import OAUTH_LOGIN_FLOW_CACHE_PREFIX, login_via_oauth2

	if not code:
		return _google_failed("cancelled")
	if not state or frappe.cache.get_value(f"{OAUTH_LOGIN_FLOW_CACHE_PREFIX}:{state}") is None:
		return _google_failed("expired")
	try:
		login_via_oauth2("google", code, state, decoder=decoder_compat)
	except Exception:
		frappe.db.rollback()
		frappe.log_error("Google sign-in failed")
		return _google_failed("failed")
	if frappe.local.response.get("type") == "page":  # Frappe rendered an error page instead of logging in
		title = frappe.local.message_title
		reason = {_("Not Allowed"): "disabled", "Signup is Disabled": "signup_off"}.get(title, "failed")
		return _google_failed(reason)


def _google_failed(reason: str) -> None:
	frappe.local.response.pop("http_status_code", None)
	frappe.local.response["type"] = "redirect"
	frappe.local.response["location"] = f"/sign-in?google={reason}"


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
