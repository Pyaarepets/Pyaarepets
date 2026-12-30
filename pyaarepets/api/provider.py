"""The provider's own business: becoming a provider, submitting for review and the enquiry inbox.

Business details, categories, rates, hours and evidence are saved through the REST API.
"""

import frappe
from frappe import _

from pyaarepets.providers.doctype.service_provider.service_provider import (
	BRANCH_COPY_FIELDS,
	BRANCH_COPY_TABLES,
	category_questions,
)

from pyaarepets.services import accounts, business_report

CLOSED_STATUSES = ("Completed", "No Show", "Declined", "Cancelled")
INBOX_FIELDS = (
	"service_provider",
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
def submit_application(name: str):
	doc = frappe.get_doc("Service Provider", name)
	doc.check_permission("write")
	doc.submit_for_review()
	return doc.as_dict()


@frappe.whitelist(methods=["GET"])
def list_business_enquiries(business: str | None = None, closed_limit: int = 50, enquiry: str | None = None):
	"""Enquiries to the user's business, with only the pet details the parent chose to share."""
	user = accounts.require_login()
	# Open enquiries all come back; only the finished ones, which keep growing, are paged.
	mine = business_report.scope(user, business)

	def fetch(filters, **kwargs):
		return frappe.get_list(
			"Service Enquiry", filters=filters, fields=list(INBOX_FIELDS), order_by="modified desc", **kwargs
		)

	enquiries = fetch({**mine, "status": ("not in", CLOSED_STATUSES)}, limit_page_length=0)
	enquiries += fetch(
		{**mine, "status": ("in", CLOSED_STATUSES)}, limit_page_length=min(max(closed_limit, 1), 1000)
	)
	# A link to one enquiry opens it however old it is, still only if it is the owner's.
	if enquiry and not any(e.name == enquiry for e in enquiries):
		enquiries += fetch({"provider_user": user, "name": enquiry})
	if not enquiries:
		return []
	pets = business_report.by_name(
		"Pet", {e.pet for e in enquiries if e.pet}, ["name", "species", "breed", "date_of_birth"]
	)
	parents = business_report.by_name(
		"Pet Parent", {e.pet_parent for e in enquiries if e.pet_parent}, ["name", "full_name", "mobile_no"]
	)
	deleted_parent = frappe._dict(full_name=_("Deleted account"))
	records = frappe.get_all(
		"Pet Health Record",
		filters={"pet": ("in", list(pets)), "record_type": ("in", list(SHARED_RECORD_TYPES.values()))},
		fields=["pet", "record_type", "title", "record_date"],
		order_by="record_date desc",
	)
	areas = business_report.branch_areas(user)
	for e in enquiries:
		e.branch = areas.get(e.service_provider)
		pet, parent = pets.get(e.pet) or frappe._dict(), parents.get(e.pet_parent) or deleted_parent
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


@frappe.whitelist(methods=["GET"])
def get_business_dashboard(business: str | None = None):
	"""The signed-in business's dashboard: today, this month against last month, and what's coming up."""
	return business_report.dashboard(accounts.require_login(), business)


@frappe.whitelist(methods=["GET"])
def get_business_report(
	from_date: str,
	to_date: str,
	status: str | None = None,
	service: str | None = None,
	species: str | None = None,
	breed: str | None = None,
	business: str | None = None,
):
	"""The signed-in business's report for a period, narrowed by status, service, species or breed."""
	return business_report.report(
		accounts.require_login(),
		from_date,
		to_date,
		business=business,
		status=status,
		service=service,
		species=species,
		breed=breed,
	)


@frappe.whitelist(methods=["GET"])
def get_maps_key() -> str | None:
	"""Browser key for Google Maps (site config). Restrict it by HTTP referrer in Google Cloud."""
	return frappe.conf.get("pyaarepets_google_maps_key")


@frappe.whitelist(methods=["POST"])
def create_branch(area: str, address: str, city: str, state: str, pincode: str, phone: str) -> str:
	"""Add a branch of the signed-in owner's main business, starting as a draft copy of it."""
	user = accounts.require_login()
	name = frappe.db.get_value("Service Provider", {"user": user, "is_branch": 0}, "name")
	if not name:
		frappe.throw(_("Add your main business first."))
	main = frappe.get_doc("Service Provider", name)
	main.check_permission("write")
	if main.status == "Suspended":
		frappe.throw(_("Your business is suspended. Contact support."), frappe.PermissionError)
	branch = frappe.new_doc("Service Provider")
	for field in BRANCH_COPY_FIELDS:
		branch.set(field, main.get(field))
	for table in BRANCH_COPY_TABLES:
		for row in main.get(table):
			values = row.as_dict(no_default_fields=True)
			branch.append(table, values)
	branch.update(
		{
			"main_business": name,
			"user": user,
			"area": area,
			"address": address,
			"city": city,
			"state": state,
			"pincode": pincode,
			"phone": phone,
		}
	)
	branch.insert()
	return branch.name


@frappe.whitelist(methods=["GET"])
def get_category_questions(categories: str) -> list[dict]:
	accounts.require_login()
	names = frappe.parse_json(categories)
	if not isinstance(names, list):
		frappe.throw(_("Choose your categories."))
	return category_questions([str(n) for n in names[:30]])
