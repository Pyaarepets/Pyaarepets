"""Indian mobile number validation and normalisation.

Pure Python (no Frappe import) so it can be unit-tested without a bench.
"""

import re

_SEPARATORS = re.compile(r"[\s\-().]")
_INDIAN_MOBILE = re.compile(r"^[6-9]\d{9}$")


class InvalidMobileNumber(ValueError):
	pass


def normalize_indian_mobile(raw: object) -> str:
	"""Return the canonical form ``+91XXXXXXXXXX``, or raise InvalidMobileNumber.

	Accepts common user inputs: ``98765 43210``, ``098765-43210``, ``+91 98765 43210``,
	``919876543210``, ``00919876543210``.
	"""
	if not isinstance(raw, str):
		raise InvalidMobileNumber("Mobile number is required")

	value = _SEPARATORS.sub("", raw.strip())

	if value.startswith("+91"):
		value = value[3:]
	elif value.startswith("0091"):
		value = value[4:]
	elif len(value) == 12 and value.startswith("91"):
		value = value[2:]
	elif len(value) == 11 and value.startswith("0"):
		value = value[1:]

	if not _INDIAN_MOBILE.match(value):
		raise InvalidMobileNumber("Enter a valid 10-digit Indian mobile number")

	return "+91" + value


def mask_mobile(mobile: str) -> str:
	"""Mask a canonical mobile for logs/UI: ``+91******3210``."""
	return mobile[:3] + "*" * (len(mobile) - 7) + mobile[-4:]
