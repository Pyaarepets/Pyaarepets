"""Public provider listings: approved providers only, and no private data."""

import frappe

CARD_FIELDS = ("name", "business_name", "category", "area", "verified_on", "accepting_enquiries")
DETAIL_FIELDS = (*CARD_FIELDS, "areas_served", "phone", "description", "photo", "verified_scope")


def search(category: str | None = None, area: str | None = None) -> list[dict]:
	"""Approved providers with their price range, in two queries."""
	filters = {"status": "Approved"}
	if category:
		filters["category"] = category
	if area:
		filters["area"] = area
	providers = frappe.get_all(
		"Service Provider", filters=filters, fields=list(CARD_FIELDS), order_by="business_name asc"
	)
	prices = frappe.get_all(
		"Service Provider Service",
		filters={
			"parenttype": "Service Provider",
			"parent": ("in", [p.name for p in providers] or [""]),
			"is_active": 1,
		},
		fields=["parent", {"MIN": "price_from", "as": "low"}, {"MAX": "price_to", "as": "high"}],
		group_by="parent",
	)
	by_provider = {row.parent: row for row in prices}
	for p in providers:
		row = by_provider.get(p.name)
		p.price_from = row.low if row else None
		p.price_to = (row.high or row.low) if row else None
	return providers


def detail(name: str) -> dict | None:
	doc = frappe.get_doc("Service Provider", name)
	if doc.status != "Approved":
		return None
	services = [s for s in doc.services if s.is_active]
	return {
		**{f: doc.get(f) for f in DETAIL_FIELDS},
		"services": [
			{f: s.get(f) for f in ("service", "duration", "price_from", "price_to")} for s in services
		],
		"rates": [{f: r.get(f) for f in ("service", "breed", "amount")} for r in doc.rates],
		"hours": [{f: h.get(f) for f in ("day", "opens_at", "closes_at", "is_closed")} for h in doc.hours],
	}
