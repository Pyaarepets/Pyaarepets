"""Thin wrapper around Frappe's own session handling (LoginManager)."""

import frappe


def start_session(user: str) -> None:
	"""Log ``user`` in using Frappe's standard session (sets the ``sid`` cookie)."""
	from frappe.auth import LoginManager

	login_manager = getattr(frappe.local, "login_manager", None) or LoginManager()
	login_manager.login_as(user)
