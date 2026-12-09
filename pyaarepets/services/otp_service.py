"""OTP issue/verify backed by the Frappe Redis cache. Channel-agnostic (email now, SMS later).

Stored per identifier (keys are site-scoped by ``frappe.cache.make_key``):
- ``pyaarepets:otp:<id>``           {"hash", "purpose"}; hash = HMAC(otp) bound to purpose + id; TTL
- ``pyaarepets:otp_attempts:<id>``  wrong-attempt counter, same TTL
- ``pyaarepets:otp_cooldown:<id>``  resend cooldown
- ``pyaarepets:otp_sends:<id>``     sends in the current hour
The plain OTP is never stored.
"""

from collections.abc import Callable

import frappe
from frappe import _
from frappe.utils.password import get_encryption_key, get_password_reset_limit

from pyaarepets.utils.otp import generate_otp, hash_otp, is_valid_otp_format, otp_matches

OTP_TTL_SECONDS = 5 * 60
RESEND_COOLDOWN_SECONDS = 5 * 60
MAX_SENDS_PER_HOUR = 5
MAX_VERIFY_ATTEMPTS = 5
PURPOSES = ("signup", "reset")


def _key(kind: str, identifier: str) -> str:
	return f"pyaarepets:{kind}:{identifier}"


def _incr(key: str, ttl: int) -> int:
	"""Atomic counter with a fixed window (same pattern as frappe.rate_limiter).

	Raw redis ``set`` is safe here because ``full_key`` is already site-scoped by ``make_key``.
	"""
	full_key = frappe.cache.make_key(key)
	frappe.cache.set(full_key, 0, ex=ttl, nx=True)  # nosemgrep: frappe-cache-breaks-multitenancy
	return int(frappe.cache.incrby(full_key, 1))


def _bind(purpose: str, identifier: str) -> str:
	return f"{purpose}:{identifier}"


def _dev_fixed_otp() -> str | None:
	"""Optional fixed OTP for local development / e2e tests ONLY (requires developer_mode)."""
	value = frappe.conf.get("pyaarepets_dev_fixed_otp")
	if value and frappe.conf.get("developer_mode") and is_valid_otp_format(str(value)):
		return str(value)
	return None


def issue_otp(identifier: str, purpose: str, send: Callable[[str, str], None]) -> dict:
	"""Create an OTP for ``identifier`` (e.g. an email) and deliver it with ``send(identifier, otp)``."""
	if purpose not in PURPOSES:
		frappe.throw(_("Invalid OTP purpose."))

	if frappe.cache.get_value(_key("otp_cooldown", identifier), expires=True):
		frappe.throw(
			_("Please wait {0} minutes before requesting another code.").format(
				RESEND_COOLDOWN_SECONDS // 60
			),
			frappe.RateLimitExceededError,
		)

	# Reset codes follow System Settings' "Password Reset Link Generation Limit", like Frappe's reset link.
	max_sends = get_password_reset_limit() if purpose == "reset" else MAX_SENDS_PER_HOUR
	if _incr(_key("otp_sends", identifier), 60 * 60) > max_sends:
		frappe.throw(_("Too many code requests. Please try again later."), frappe.RateLimitExceededError)

	otp = _dev_fixed_otp() or generate_otp()
	frappe.cache.delete_value(_key("otp_attempts", identifier))
	frappe.cache.set_value(
		_key("otp", identifier),
		{"hash": hash_otp(otp, _bind(purpose, identifier), get_encryption_key()), "purpose": purpose},
		expires_in_sec=OTP_TTL_SECONDS,
	)

	try:
		send(identifier, otp)
	except Exception:
		frappe.cache.delete_value(_key("otp", identifier))
		raise

	frappe.cache.set_value(_key("otp_cooldown", identifier), 1, expires_in_sec=RESEND_COOLDOWN_SECONDS)
	return {"expires_in": OTP_TTL_SECONDS, "resend_after": RESEND_COOLDOWN_SECONDS}


def verify_otp(identifier: str, otp: str) -> str | None:
	"""Return the OTP's purpose exactly once for a correct, unexpired OTP; otherwise None."""
	if not is_valid_otp_format(otp):
		return None

	state = frappe.cache.get_value(_key("otp", identifier), expires=True)
	if not state:
		return None

	if _incr(_key("otp_attempts", identifier), OTP_TTL_SECONDS) > MAX_VERIFY_ATTEMPTS:
		clear_otp(identifier)
		return None

	purpose = state.get("purpose")
	if otp_matches(otp, _bind(purpose, identifier), get_encryption_key(), state.get("hash")):
		clear_otp(identifier)
		return purpose

	return None


def clear_otp(identifier: str) -> None:
	frappe.cache.delete_value([_key("otp", identifier), _key("otp_attempts", identifier)])
