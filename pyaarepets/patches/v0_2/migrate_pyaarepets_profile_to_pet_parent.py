"""Replace the old "PyaarePets Profile" DocType with "Pet Parent" (founder decision, 2026-11-29).

Copies any existing rows, then deletes the old DocType. Safe to re-run; a no-op on fresh sites.
"""

import frappe

OLD = "PyaarePets Profile"
NEW = "Pet Parent"
LANGUAGE_CODES = {"English": "en", "Hindi": "hi", "Gujarati": "gu"}
OLD_FIELDS = [
	"user",
	"full_name",
	"mobile_no",
	"email",
	"city",
	"address",
	"pincode",
	"preferred_language",
	"profile_image",
	"accepted_terms_on",
]


def execute():
	if not frappe.db.exists("DocType", OLD):
		return
	if frappe.db.table_exists(OLD):
		for row in frappe.get_all(OLD, fields=OLD_FIELDS):
			migrate_row(row)
	frappe.delete_doc("DocType", OLD, force=True, ignore_missing=True)


def build_pet_parent(row: dict) -> dict | None:
	"""Map an old profile row to new Pet Parent values (None = skip)."""
	user = row.get("user")
	if not user or not frappe.db.exists("User", user):
		return None
	if frappe.db.exists(NEW, {"user": user}):
		return None
	return {
		"doctype": NEW,
		"user": user,
		"full_name": row.get("full_name") or user,
		"email": (row.get("email") or frappe.db.get_value("User", user, "email") or "").lower(),
		# Old accounts verified the mobile number by OTP; email was not verified.
		"email_verified": 0,
		"mobile_no": row.get("mobile_no"),
		"mobile_verified": 1,
		"preferred_language": LANGUAGE_CODES.get(row.get("preferred_language") or "", "en"),
		"address": row.get("address"),
		"city": row.get("city"),
		"pincode": row.get("pincode"),
		"profile_image": row.get("profile_image"),
		"accepted_terms_on": row.get("accepted_terms_on"),
	}


def migrate_row(row: dict) -> str | None:
	values = build_pet_parent(row)
	if not values:
		return None
	doc = frappe.get_doc(values)
	doc.insert(ignore_permissions=True, ignore_mandatory=True)
	if not frappe.db.exists("Has Role", {"parent": values["user"], "role": "Pet Parent"}):
		frappe.get_doc("User", values["user"]).add_roles("Pet Parent")
	return doc.name
