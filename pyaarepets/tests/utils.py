"""Shared helpers for PyaarePets tests."""

import random

import frappe


def random_mobile() -> str:
	return "+91" + random.choice("6789") + "".join(random.choices("0123456789", k=9))


def random_email(prefix: str = "pp") -> str:
	return f"{prefix}.{frappe.generate_hash(length=8)}@example.com"
