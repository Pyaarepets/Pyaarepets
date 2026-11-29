"""OTP generation and constant-time verification helpers.

Pure Python (no Frappe import). The OTP itself is never stored, only an HMAC of it.
"""

import hashlib
import hmac
import re
import secrets

OTP_LENGTH = 6
_OTP_FORMAT = re.compile(r"^\d{%d}$" % OTP_LENGTH)


def generate_otp(length: int = OTP_LENGTH) -> str:
	"""Cryptographically secure numeric OTP (leading zeros allowed)."""
	return "".join(secrets.choice("0123456789") for _ in range(length))


def is_valid_otp_format(value: object) -> bool:
	return isinstance(value, str) and bool(_OTP_FORMAT.match(value))


def hash_otp(otp: str, mobile: str, secret: str) -> str:
	"""HMAC-SHA256 bound to the mobile number, so a hash cannot be replayed for another number."""
	if not secret:
		raise ValueError("secret is required")
	msg = f"{mobile}:{otp}".encode()
	return hmac.new(secret.encode(), msg, hashlib.sha256).hexdigest()


def otp_matches(candidate: str, mobile: str, secret: str, stored_hash: str) -> bool:
	if not is_valid_otp_format(candidate) or not stored_hash:
		return False
	return hmac.compare_digest(hash_otp(candidate, mobile, secret), stored_hash)
