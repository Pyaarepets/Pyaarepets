"""Masking helpers for logs and UI. Pure Python (no Frappe import)."""


def mask_email(email: str) -> str:
	"""``asha.patel@gmail.com`` -> ``as******el@gmail.com``. Short local parts keep one char."""
	local, sep, domain = (email or "").partition("@")
	if not sep:
		return "***"
	if len(local) <= 4:
		return local[:1] + "*" * max(len(local) - 1, 1) + "@" + domain
	return local[:2] + "*" * (len(local) - 4) + local[-2:] + "@" + domain
