"""The provider's own business: application (PR-01 to PR-05), listing (PR-02, PR-07/08), enquiries and
appointments (PR-09, PR-10). Verification decisions are made by staff in Desk (AD-04/05).
"""

import frappe
from frappe import _

from pyaarepets.services.accounts import ROLE_SERVICE_PROVIDER, require_login
from pyaarepets.services.providers import get_my_provider, listing
from pyaarepets.utils.enquiry import PROVIDER

BUSINESS_FIELDS = (
	"business_name",
	"category",
	"phone",
	"email",
	"area",
	"areas_served",
	"address",
	"state",
	"pincode",
	"description",
	"photo",
	"accepting_enquiries",
)
SERVICE_FIELDS = ("service_name", "duration", "price_from", "price_to", "is_active")
HOURS_FIELDS = ("day", "opens_at", "closes_at", "is_closed")
ENQUIRY_FIELDS = (
	"name",
	"pet",
	"pet_parent",
	"service_name",
	"message",
	"preferred_time",
	"status",
	"provider_reply",
	"internal_note",
	"appointment_on",
	"creation",
	*("share_age", "share_vaccinations", "share_allergies", "share_phone"),
)


def _my_provider():
	doc = get_my_provider(require_login())
	if not doc:
		frappe.throw(_("You haven't started a business application yet."), frappe.DoesNotExistError)
	return doc


def _serialize(doc) -> dict:
	return {
		**listing(doc),
		**{
			f: doc.get(f)
			for f in ("status", "email", "address", "state", "pincode", "submitted_on", "renewal_due_on")
		},
		"decision_reason_code": doc.decision_reason_code,
		"decision_note": doc.decision_note,
		"missing_evidence": doc.missing_evidence(),
		"evidence": [
			{f: e.get(f) for f in ("name", "evidence_name", "file", "review_status", "reviewer_note")}
			for e in doc.evidence
		],
		"history": [
			{f: h.get(f) for f in ("status", "reason_code", "note", "changed_on")}
			for h in reversed(doc.verification_history)
		],
	}


@frappe.whitelist(methods=["GET"])
def get_my_business():
	doc = get_my_provider(require_login())
	return _serialize(doc) if doc else None


@frappe.whitelist(methods=["POST"])
def save_business(**values):
	"""Start an application (first call) or update the business details."""
	user = require_login()
	changes = {f: values[f] for f in BUSINESS_FIELDS if f in values}
	doc = get_my_provider(user)
	if doc:
		doc.update(changes)
		doc.save()
	else:
		if ROLE_SERVICE_PROVIDER not in frappe.get_roles(user):
			user_doc = frappe.get_doc("User", user)
			user_doc.flags.ignore_permissions = True  # a user can't grant themselves roles in Desk
			user_doc.add_roles(ROLE_SERVICE_PROVIDER)
		doc = frappe.get_doc({"doctype": "Service Provider", "user": user, **changes}).insert()
	return _serialize(doc)


@frappe.whitelist(methods=["POST"])
def save_services(services: list[dict]):
	doc = _my_provider()
	doc.set("services", [{f: s.get(f) for f in SERVICE_FIELDS} for s in services])
	doc.save()
	return _serialize(doc)


@frappe.whitelist(methods=["POST"])
def save_hours(hours: list[dict]):
	doc = _my_provider()
	doc.set("hours", [{f: h.get(f) for f in HOURS_FIELDS} for h in hours])
	doc.save()
	return _serialize(doc)


@frappe.whitelist(methods=["POST"])
def attach_evidence(evidence_name: str, file_url: str):
	"""Link a file uploaded with Frappe's ``upload_file`` (attached to this provider, private)."""
	doc = _my_provider()
	row = next((e for e in doc.evidence if e.evidence_name == evidence_name), None)
	if not row:
		frappe.throw(_("Unknown evidence item."))
	if not frappe.db.exists(
		"File",
		{
			"file_url": file_url,
			"attached_to_doctype": doc.doctype,
			"attached_to_name": doc.name,
			"is_private": 1,
		},
	):
		frappe.throw(_("Upload the file to your application first."))
	row.file = file_url
	doc.save()
	return _serialize(doc)


@frappe.whitelist(methods=["POST"])
def submit_application():
	doc = _my_provider()
	doc.submit_for_review()
	return _serialize(doc)


# Enquiries and appointments (provider side) -----------------------------------------------------


def _enquiry_view(enquiry: dict) -> dict:
	"""The provider sees the pet basics plus only what the parent chose to share."""
	pet = frappe.db.get_value(
		"Pet", enquiry["pet"], ["pet_name", "species", "breed", "date_of_birth"], as_dict=True
	)
	parent = frappe.db.get_value(
		"Pet Parent", enquiry.pop("pet_parent"), ["full_name", "mobile_no"], as_dict=True
	)
	shared = {
		"pet_name": pet.pet_name,
		"species": pet.species,
		"breed": pet.breed,
		"parent_name": parent.full_name,
		"date_of_birth": pet.date_of_birth if enquiry["share_age"] else None,
		"phone": parent.mobile_no if enquiry["share_phone"] else None,
		"records": [],
	}
	types = [
		t
		for f, t in (("share_vaccinations", "Vaccination"), ("share_allergies", "Allergy / Condition"))
		if enquiry[f]
	]
	if types:
		shared["records"] = frappe.get_all(
			"Pet Health Record",
			filters={"pet": enquiry["pet"], "record_type": ("in", types)},
			fields=["record_type", "title", "record_date", "next_due_date"],
			order_by="record_date desc",
		)
	return {**enquiry, "shared": shared}


def _my_enquiry(name: str):
	doc = _my_provider()
	enquiry = frappe.get_doc("Service Enquiry", name)
	if enquiry.service_provider != doc.name:
		frappe.throw(_("Not an enquiry for your business."), frappe.PermissionError)
	return enquiry


@frappe.whitelist(methods=["GET"])
def list_business_enquiries():
	doc = _my_provider()
	return [
		_enquiry_view(e)
		for e in frappe.get_list(
			"Service Enquiry",
			filters={"service_provider": doc.name},
			fields=list(ENQUIRY_FIELDS),
			order_by="modified desc",
		)
	]


@frappe.whitelist(methods=["POST"])
def update_business_enquiry(
	name: str, action: str, reply: str | None = None, appointment_on: str | None = None
):
	"""Provider actions: reply, propose (a time), decline, complete, no_show."""
	enquiry = _my_enquiry(name)
	enquiry.apply_action(action, PROVIDER, reply=reply, appointment_on=appointment_on)
	return _enquiry_view({f: enquiry.get(f) for f in ENQUIRY_FIELDS})


@frappe.whitelist(methods=["POST"])
def set_internal_note(name: str, note: str):
	enquiry = _my_enquiry(name)
	enquiry.internal_note = (note or "").strip()[:1000] or None
	enquiry.save()
	return {"ok": True}
