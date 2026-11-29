"""Short-lived signup ticket issued after a verified signup OTP.

It carries the **verified email**, so the details form does not need another OTP.
Stored in the Frappe Redis cache.
"""

import secrets

import frappe

SIGNUP_TICKET_TTL_SECONDS = 10 * 60


def _key(token: str) -> str:
	return f"pyaarepets:signup_ticket:{token}"


def _valid_token(token: object) -> bool:
	return isinstance(token, str) and 20 <= len(token) <= 100


def create(email: str) -> str:
	token = secrets.token_urlsafe(32)
	frappe.cache.set_value(_key(token), email, expires_in_sec=SIGNUP_TICKET_TTL_SECONDS)
	return token


def peek(token: object) -> str | None:
	if not _valid_token(token):
		return None
	return frappe.cache.get_value(_key(token), expires=True)


def consume(token: str) -> None:
	if _valid_token(token):
		frappe.cache.delete_value(_key(token))
