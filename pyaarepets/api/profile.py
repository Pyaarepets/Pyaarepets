"""Account and Pet Parent profile for the logged-in user (web and mobile)."""

import frappe
from frappe import _
from frappe.utils import getdate

from pyaarepets.services import accounts

EDITABLE_FIELDS = (
	"full_name",
	"preferred_language",
	"mobile_no",
	"address",
	"city",
	"state",
	"pincode",
	"notify_reminders",
	"notify_enquiries",
)
PUBLIC_FIELDS = (
	"name",
	"email",
	"email_verified",
	"profile_image",
	*EDITABLE_FIELDS,
)


def serialize(doc) -> dict:
	data = {field: doc.get(field) for field in PUBLIC_FIELDS}
	for field in ("email_verified", "notify_reminders", "notify_enquiries"):
		data[field] = bool(doc.get(field))
	record_counts = frappe.get_all("Pet", filters={"pet_parent": doc.name}, pluck="record_count")
	data["pets"] = len(record_counts)
	data["records"] = sum(record_counts)
	data["joined"] = str(getdate(doc.creation))
	return data


@frappe.whitelist(methods=["GET"])
def get_account():
	"""Who is logged in and which parts of the app they use."""
	user = accounts.require_login()
	roles = set(frappe.get_roles(user))
	businesses = frappe.get_all(
		"Service Provider",
		filters={"user": user},
		fields=["name", "business_name", "area", "is_branch", "status"],
		order_by="is_branch asc, creation asc",
	)
	return {
		"user": user,
		"full_name": frappe.db.get_value("User", user, "full_name"),
		"is_pet_parent": bool(frappe.db.exists("Pet Parent", {"user": user})),
		"is_provider": accounts.ROLE_SERVICE_PROVIDER in roles,
		"needs_setup": not set(accounts.END_USER_ROLES) & roles,
		"business": businesses[0].name if businesses else None,
		"businesses": businesses,
	}


@frappe.whitelist(methods=["GET"])
def get_my_profile():
	doc = accounts.get_my_pet_parent()
	doc.check_permission("read")
	return serialize(doc)


@frappe.whitelist(methods=["POST", "PUT"])
def update_my_profile(
	full_name: str | None = None,
	preferred_language: str | None = None,
	mobile_no: str | None = None,
	address: str | None = None,
	city: str | None = None,
	state: str | None = None,
	pincode: str | None = None,
	notify_reminders: bool | None = None,
	notify_enquiries: bool | None = None,
):
	"""Update the profile; the email is the verified login and can't change here."""
	doc = accounts.get_my_pet_parent()
	values = {
		"full_name": full_name,
		"preferred_language": preferred_language,
		"mobile_no": mobile_no,
		"address": address,
		"city": city,
		"state": state,
		"pincode": pincode,
		"notify_reminders": notify_reminders,
		"notify_enquiries": notify_enquiries,
	}
	changes = {k: v for k, v in values.items() if v is not None and k in EDITABLE_FIELDS}
	if changes:
		doc.update(changes)
		doc.save()  # DocType permissions + has_permission hook + controller validation
	return serialize(doc)


@frappe.whitelist(methods=["POST"])
def complete_setup(full_name: str, account_type: str):
	"""Finish a Google sign-up: choose Pet Parent or business and give the name."""
	accounts.setup_account(accounts.require_login(), full_name, account_type)
	return get_account()


@frappe.whitelist(methods=["POST"])
def request_account_deletion(confirm: str):
	"""Deactivate my account and ask staff to delete my data; ``confirm`` must be the word DELETE."""
	user = accounts.require_login()
	if (confirm or "").strip().upper() != "DELETE":
		frappe.throw(_("Type DELETE to confirm."))
	accounts.request_deletion(user)
	return {"ok": True}
