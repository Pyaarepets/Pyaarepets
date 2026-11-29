"""Short-lived signup ticket issued after a verified OTP for a number with no account yet.

Lets the user fill in the signup form without re-entering an OTP. Stored in the Frappe Redis cache.
"""

import secrets

import frappe

SIGNUP_TICKET_TTL_SECONDS = 10 * 60


def _key(token: str) -> str:
	return f"pyaarepets:signup_ticket:{token}"


def _valid_token(token: object) -> bool:
	return isinstance(token, str) and 20 <= len(token) <= 100


def create(mobile: str) -> str:
	token = secrets.token_urlsafe(32)
	frappe.cache.set_value(_key(token), mobile, expires_in_sec=SIGNUP_TICKET_TTL_SECONDS)
	return token


def peek(token: object) -> str | None:
	if not _valid_token(token):
		return None
	return frappe.cache.get_value(_key(token), expires=True)


def consume(token: str) -> None:
	if _valid_token(token):
		frappe.cache.delete_value(_key(token))
