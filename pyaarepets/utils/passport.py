"""Passport share-link tokens. Pure Python (no Frappe import).

A link carries a high-entropy random token. Only its SHA-256 hash is used for lookup, so a database
read never reveals a working link; unknown, revoked and expired tokens all get the same answer.
"""

import hashlib
import secrets
from datetime import datetime, timedelta

TOKEN_BYTES = 32
EXPIRY_CHOICES = {
	"24h": timedelta(hours=24),
	"7d": timedelta(days=7),
	"30d": timedelta(days=30),
	"never": None,
}


def new_token() -> str:
	return secrets.token_urlsafe(TOKEN_BYTES)


def hash_token(token: str) -> str:
	return hashlib.sha256(token.encode()).hexdigest()


def looks_like_token(token: object) -> bool:
	"""Cheap shape check before any database lookup (token_urlsafe(32) gives 43 URL-safe chars)."""
	return (
		isinstance(token, str)
		and 40 <= len(token) <= 64
		and token.replace("-", "").replace("_", "").isalnum()
	)


def expiry_from_choice(choice: str, now: datetime) -> datetime | None:
	"""Expiry time for a UI choice ("24h", "7d", "30d", "never"). Raises KeyError for anything else."""
	delta = EXPIRY_CHOICES[choice]
	return now + delta if delta else None
