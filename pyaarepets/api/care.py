"""Find care (PP-11, PP-12/13) and the pet parent's enquiries and appointments (PP-14/15).

Discovery is public (guests may browse approved listings, PRD §3 "Guest"); only approved providers
are ever returned. Enquiries need a logged-in Pet Parent.
"""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services.accounts import get_my_pet_parent
from pyaarepets.services.providers import listing
from pyaarepets.utils.enquiry import PARENT

ENQUIRY_FIELDS = (
	"name",
	"service_provider",
	"service_name",
	"pet",
	"message",
	"preferred_time",
	"status",
	"provider_reply",
	"appointment_on",
	"creation",
	"modified",
)
SHARE_FIELDS = ("share_age", "share_vaccinations", "share_allergies", "share_phone")


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
def list_categories():
	return frappe.get_all(
		"Service Category",
		filters={"is_active": 1},
		fields=["name", "category_name", "category_name_gu"],
		order_by="sort_order asc, name asc",
	)


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=120, seconds=60)
def search_providers(category: str | None = None, area: str | None = None):
	filters = {"status": "Approved"}
	if category:
		filters["category"] = category
	if area:
		filters["area"] = area
	names = frappe.get_all("Service Provider", filters=filters, pluck="name", order_by="business_name asc")
	return {
		"providers": [listing(frappe.get_doc("Service Provider", n)) for n in names],
		"areas": frappe.get_all(
			"Service Provider",
			filters={"status": "Approved"},
			pluck="area",
			distinct=True,
			order_by="area asc",
		),
	}


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=120, seconds=60)
def get_provider(name: str):
	if frappe.db.get_value("Service Provider", name, "status") != "Approved":
		frappe.throw(_("This provider isn't available on PyaarePets."), frappe.DoesNotExistError)
	return listing(frappe.get_doc("Service Provider", name))


# Enquiries (pet parent side) --------------------------------------------------------------------


def _serialize(enquiry: dict) -> dict:
	enquiry["provider_name"] = frappe.db.get_value(
		"Service Provider", enquiry["service_provider"], "business_name"
	)
	enquiry["pet_name"] = frappe.db.get_value("Pet", enquiry["pet"], "pet_name")
	return enquiry


@frappe.whitelist(methods=["POST"])
@rate_limit(limit=20, seconds=60 * 60)
def send_enquiry(
	service_provider: str,
	pet: str,
	message: str,
	service_name: str | None = None,
	preferred_time: str | None = None,
	**sharing,
):
	get_my_pet_parent()
	frappe.get_doc("Pet", pet).check_permission("read")
	enquiry = frappe.get_doc(
		{
			"doctype": "Service Enquiry",
			"service_provider": service_provider,
			"pet": pet,
			"message": message,
			"service_name": service_name,
			"preferred_time": preferred_time,
			**{field: int(bool(sharing.get(field))) for field in SHARE_FIELDS},
		}
	).insert()
	return _serialize({f: enquiry.get(f) for f in ENQUIRY_FIELDS})


@frappe.whitelist(methods=["GET"])
def list_my_enquiries():
	parent = get_my_pet_parent()
	return [
		_serialize(e)
		for e in frappe.get_list(
			"Service Enquiry",
			filters={"pet_parent": parent.name},
			fields=list(ENQUIRY_FIELDS),
			order_by="modified desc",
		)
	]


@frappe.whitelist(methods=["POST"])
def update_my_enquiry(name: str, action: str):
	"""Pet parent actions: ``confirm`` a proposed appointment or ``cancel``."""
	parent = get_my_pet_parent()
	enquiry = frappe.get_doc("Service Enquiry", name)
	if enquiry.pet_parent != parent.name:
		frappe.throw(_("Not your enquiry."), frappe.PermissionError)
	enquiry.apply_action(action, PARENT)
	return _serialize({f: enquiry.get(f) for f in ENQUIRY_FIELDS})
