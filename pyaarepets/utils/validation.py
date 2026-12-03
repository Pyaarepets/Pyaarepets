"""Small field validators shared by DocTypes. Pure Python (no Frappe import)."""

import re

_PINCODE = re.compile(r"^[1-9]\d{5}$")


def is_valid_pincode(value: str) -> bool:
	"""Indian 6-digit PIN code (never starts with 0)."""
	return bool(_PINCODE.match(value or ""))


def clean_text(value: object) -> str:
	"""Collapse runs of whitespace and trim. Non-strings become an empty string."""
	return " ".join(value.split()) if isinstance(value, str) else ""
