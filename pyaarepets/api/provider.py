"""The provider's own business: becoming a provider, submitting for review and the enquiry inbox.

Business details, categories, rates, hours and evidence are saved through the REST API.
"""

import frappe
from frappe import _

from pyaarepets.services import accounts

INBOX_FIELDS = (
	"name",
	"pet",
	"pet_name",
	"pet_parent",
	"service",
	"message",
	"preferred_time",
	"status",
	"provider_reply",
	"internal_note",
	"appointment_on",
	"creation",
	"share_age",
	"share_vaccinations",
	"share_allergies",
	"share_phone",
)
SHARED_RECORD_TYPES = {"share_vaccinations": "Vaccination", "share_allergies": "Allergy / Condition"}


@frappe.whitelist(methods=["POST"])
def enable_business():
	"""Add the Service Provider role so a Pet Parent can list a business."""
	accounts.add_role(accounts.require_login(), accounts.ROLE_SERVICE_PROVIDER)
	return {"ok": True}


@frappe.whitelist(methods=["POST"])
def submit_application(name: str):
	doc = frappe.get_doc("Service Provider", name)
	doc.check_permission("write")
	doc.submit_for_review()
	return doc.as_dict()


@frappe.whitelist(methods=["GET"])
def list_business_enquiries():
	"""Enquiries to the user's business, with only the pet details the parent chose to share."""
	user = accounts.require_login()
	enquiries = frappe.get_list(
		"Service Enquiry",
		filters={"provider_user": user},
		fields=list(INBOX_FIELDS),
		order_by="modified desc",
	)
	if not enquiries:
		return []
	pets = _by_name("Pet", {e.pet for e in enquiries}, ["name", "species", "breed", "date_of_birth"])
	parents = _by_name("Pet Parent", {e.pet_parent for e in enquiries}, ["name", "full_name", "mobile_no"])
	records = frappe.get_all(
		"Pet Health Record",
		filters={"pet": ("in", list(pets)), "record_type": ("in", list(SHARED_RECORD_TYPES.values()))},
		fields=["pet", "record_type", "title", "record_date"],
		order_by="record_date desc",
	)
	for e in enquiries:
		pet, parent = pets[e.pet], parents[e.pet_parent]
		types = {t for flag, t in SHARED_RECORD_TYPES.items() if e[flag]}
		e.shared = {
			"species": pet.species,
			"breed": pet.breed,
			"parent_name": parent.full_name,
			"date_of_birth": pet.date_of_birth if e.share_age else None,
			"phone": parent.mobile_no if e.share_phone else None,
			"records": [r for r in records if r.pet == e.pet and r.record_type in types],
		}
		del e["pet_parent"]
	return enquiries


def _by_name(doctype: str, names: set, fields: list) -> dict:
	"""Rows shared with this provider through its enquiries (already permission-checked above)."""
	return {r.name: r for r in frappe.get_all(doctype, filters={"name": ("in", list(names))}, fields=fields)}
