"""Pet Parent authentication API, shared by the Next.js web app and the React Native app (D-009).

Signup: email + OTP (code emailed via the Default Outgoing Email Account), then name + mobile.
Login options:
- email + OTP             -> send_otp(purpose="login"), verify_otp
- email + password        -> Frappe built-in: POST /api/method/login {usr, pwd}
- Google                  -> Frappe built-in Social Login Key; auth URL from get_social_login_providers()
- mobile + OTP            -> coming soon (needs an SMS gateway, D-015)
- logout                  -> Frappe built-in: POST /api/method/logout

Guest endpoints here were security-reviewed (docs/15_DECISION_LOG.md, D-013) and are rate limited;
they carry Frappe's standard `# nosemgrep: guest-whitelisted-method` review marker.
"""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import accounts, otp_email, otp_service, signup_ticket
from pyaarepets.services import session as session_service


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=10, seconds=10 * 60)
def send_otp(email: str, purpose: str = "login"):
	"""Email a 6-digit code.

	- ``purpose="signup"``: the email must not belong to an existing account.
	- ``purpose="login"``: the email must belong to a Pet Parent account.
	"""
	email = accounts.clean_email(email)
	if purpose not in otp_service.PURPOSES:
		frappe.throw(_("Invalid request."))

	if purpose == "signup":
		accounts.ensure_email_available(email)
	elif not accounts.get_pet_parent_user(email):
		frappe.throw(
			_("No Pet Parent account found for this email. Please sign up first."), frappe.DoesNotExistError
		)

	info = otp_service.issue_otp(email, purpose, otp_email.make_sender(purpose))
	return {"sent": True, "email": email, "purpose": purpose, **info}


@frappe.whitelist(allow_guest=True, methods=["POST"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=20, seconds=10 * 60)
def verify_otp(email: str, otp: str):
	"""Verify the emailed code.

	- login  -> starts a Frappe session, returns ``{"status": "logged_in"}``.
	- signup -> returns ``{"status": "signup_required", "signup_token": ...}``; finish with ``complete_signup``.
	"""
	email = accounts.clean_email(email)
	purpose = otp_service.verify_otp(email, otp)
	if not purpose:
		frappe.throw(_("Incorrect or expired code. Please try again."), frappe.AuthenticationError)

	if purpose == "login":
		user = accounts.get_pet_parent_user(email)
		if not user:
			frappe.throw(_("No Pet Parent account found for this email."), frappe.AuthenticationError)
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
def complete_signup(signup_token: str, full_name: str, mobile_no: str, accept_terms: int | str = 0):
	"""Create the Pet Parent account for the email verified by ``verify_otp`` and log in."""
	if str(accept_terms) not in ("1", "true", "True"):
		frappe.throw(_("Please accept the Terms & Conditions and Privacy Policy to continue."))

	email = signup_ticket.peek(signup_token)
	if not email:
		frappe.throw(
			_("Your verification has expired. Please verify your email again."), frappe.AuthenticationError
		)

	user = accounts.create_pet_parent(email, full_name, mobile_no)
	signup_ticket.consume(signup_token)
	session_service.start_session(user)
	return {"status": "logged_in", "user": user}


def _safe_redirect(redirect_to: str | None) -> str:
	"""Only same-site relative paths, to avoid open redirects."""
	if (
		not redirect_to
		or not redirect_to.startswith("/")
		or redirect_to.startswith("//")
		or "\\" in redirect_to
	):
		return "/my-profile"
	return redirect_to


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=60, seconds=10 * 60)
def get_social_login_providers(redirect_to: str | None = None):
	"""Enabled Frappe Social Login Keys (e.g. Google) with ready-to-use authorize URLs.

	Uses Frappe's own OAuth flow. Only existing accounts can log in this way, because Frappe
	self-signup is disabled on install (Website Settings > Disable Signup).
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
