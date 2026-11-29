"""OTP issue/verify backed by the Frappe Redis cache.

Stored per mobile (keys are site-scoped by ``frappe.cache.make_key``):
- ``pyaarepets:otp:<mobile>``           HMAC of the OTP, TTL = OTP_TTL_SECONDS
- ``pyaarepets:otp_attempts:<mobile>``  wrong-attempt counter, same TTL
- ``pyaarepets:otp_cooldown:<mobile>``  resend cooldown
- ``pyaarepets:otp_sends:<mobile>``     sends in the current hour
The plain OTP is never stored.
"""

import frappe
from frappe import _
from frappe.utils.password import get_encryption_key

from pyaarepets.services import sms
from pyaarepets.utils.otp import generate_otp, hash_otp, is_valid_otp_format, otp_matches

OTP_TTL_SECONDS = 5 * 60
RESEND_COOLDOWN_SECONDS = 30
MAX_SENDS_PER_HOUR = 5
MAX_VERIFY_ATTEMPTS = 5


def _key(kind: str, mobile: str) -> str:
	return f"pyaarepets:{kind}:{mobile}"


def _incr(key: str, ttl: int) -> int:
	"""Atomic counter with a fixed window (same pattern as frappe.rate_limiter)."""
	full_key = frappe.cache.make_key(key)
	frappe.cache.set(full_key, 0, ex=ttl, nx=True)
	return int(frappe.cache.incrby(full_key, 1))


def _dev_fixed_otp() -> str | None:
	"""Optional fixed OTP for local development / e2e tests ONLY.

	Honoured only when developer_mode is on. Never set this on staging or production.
	"""
	value = frappe.conf.get("pyaarepets_dev_fixed_otp")
	if value and frappe.conf.get("developer_mode") and is_valid_otp_format(str(value)):
		return str(value)
	return None


def issue_otp(mobile: str) -> dict:
	if frappe.cache.get_value(_key("otp_cooldown", mobile), expires=True):
		frappe.throw(
			_("Please wait {0} seconds before requesting another OTP.").format(RESEND_COOLDOWN_SECONDS),
			frappe.RateLimitExceededError,
		)

	if _incr(_key("otp_sends", mobile), 60 * 60) > MAX_SENDS_PER_HOUR:
		frappe.throw(
			_("Too many OTP requests for this number. Please try again later."),
			frappe.RateLimitExceededError,
		)

	otp = _dev_fixed_otp() or generate_otp()
	frappe.cache.delete_value(_key("otp_attempts", mobile))
	frappe.cache.set_value(
		_key("otp", mobile),
		hash_otp(otp, mobile, get_encryption_key()),
		expires_in_sec=OTP_TTL_SECONDS,
	)

	try:
		sms.send_otp(mobile, otp)
	except Exception:
		frappe.cache.delete_value(_key("otp", mobile))
		raise

	frappe.cache.set_value(_key("otp_cooldown", mobile), 1, expires_in_sec=RESEND_COOLDOWN_SECONDS)
	return {"expires_in": OTP_TTL_SECONDS, "resend_after": RESEND_COOLDOWN_SECONDS}


def verify_otp(mobile: str, otp: str) -> bool:
	"""True exactly once for a correct, unexpired OTP. Wrong attempts are capped."""
	if not is_valid_otp_format(otp):
		return False

	stored_hash = frappe.cache.get_value(_key("otp", mobile), expires=True)
	if not stored_hash:
		return False

	if _incr(_key("otp_attempts", mobile), OTP_TTL_SECONDS) > MAX_VERIFY_ATTEMPTS:
		clear_otp(mobile)
		return False

	if otp_matches(otp, mobile, get_encryption_key(), stored_hash):
		clear_otp(mobile)
		return True

	return False


def clear_otp(mobile: str) -> None:
	frappe.cache.delete_value([_key("otp", mobile), _key("otp_attempts", mobile)])
