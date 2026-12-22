"""Find care (approved providers only; visitors get counts, never who they are) and enquiry actions for both sides."""

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

from pyaarepets.services import providers
from pyaarepets.services.accounts import require_login

ENQUIRY_ACTIONS = ("reply", "propose", "decline", "complete", "no_show", "confirm", "cancel")


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=120, seconds=60)
def count_providers():
	"""For visitors: how many approved businesses there are, in all and by category. Never who they are (D-065)."""
	return providers.count()


@frappe.whitelist(methods=["GET"])
def list_categories():
	return frappe.get_all(
		"Service Category",
		filters={"is_active": 1},
		fields=["name", "category_name_gu"],
		order_by="sort_order asc, name asc",
	)


@frappe.whitelist(methods=["GET"])
@rate_limit(limit=120, seconds=60)
def search_providers(category: str | None = None, area: str | None = None, query: str | None = None):
	return {
		"providers": providers.search(category, area, query),
		"areas": frappe.get_all(
			"Service Provider",
			filters={"status": "Approved"},
			pluck="area",
			distinct=True,
			order_by="area asc",
		),
	}


@frappe.whitelist(methods=["GET"])
@rate_limit(limit=120, seconds=60)
def get_provider(name: str):
	listing = providers.detail(name) if frappe.db.exists("Service Provider", name) else None
	if not listing:
		frappe.throw(_("This business isn't available on PyaarePets."), frappe.DoesNotExistError)
	return listing


@frappe.whitelist(methods=["POST"])
def update_enquiry(name: str, action: str, reply: str | None = None, appointment_on: str | None = None):
	"""Pet parent: confirm or cancel. Provider: reply, propose, decline, complete, no_show."""
	require_login()
	if action not in ENQUIRY_ACTIONS:
		frappe.throw(_("This action isn't available for this enquiry."))
	enquiry = frappe.get_doc("Service Enquiry", name)
	enquiry.check_permission("write")
	enquiry.act(action, reply=reply, appointment_on=appointment_on)
	return enquiry.as_dict(no_default_fields=True)
