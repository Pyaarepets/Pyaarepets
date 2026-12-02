"""Service Provider helpers shared by the public Find-care API and the provider's own API."""

import frappe

LISTING_FIELDS = (
	"name",
	"business_name",
	"category",
	"area",
	"areas_served",
	"phone",
	"description",
	"photo",
	"verified_scope",
	"verified_on",
	"accepting_enquiries",
)


def price_range(services) -> tuple[float | None, float | None]:
	active = [s for s in services if s.is_active]
	if not active:
		return None, None
	return min(s.price_from for s in active), max((s.price_to or s.price_from) for s in active)


def listing(doc) -> dict:
	"""What a pet parent sees on a provider's public listing (PP-11, PP-12): no private data."""
	low, high = price_range(doc.services)
	return {
		**{field: doc.get(field) for field in LISTING_FIELDS},
		"price_from": low,
		"price_to": high,
		"services": [
			{f: s.get(f) for f in ("service_name", "duration", "price_from", "price_to")}
			for s in doc.services
			if s.is_active
		],
		"hours": [{f: h.get(f) for f in ("day", "opens_at", "closes_at", "is_closed")} for h in doc.hours],
	}


def get_my_provider(user: str | None = None):
	"""The user's own Service Provider document, or None."""
	name = frappe.db.get_value("Service Provider", {"user": user or frappe.session.user}, "name")
	return frappe.get_doc("Service Provider", name) if name else None
