"""Provider listings for signed-in people: approved providers only, and no private data."""

from collections import Counter

import frappe

CARD_FIELDS = ("name", "business_name", "area", "accepting_enquiries")
DETAIL_FIELDS = (*CARD_FIELDS, "areas_served", "phone", "description", "photo", "verified_on")


def _children(doctype: str, parents: list[str], fields: list[str], **kw) -> list[dict]:
	return frappe.get_all(
		doctype,
		filters={"parenttype": "Service Provider", "parent": ("in", parents or [""])},
		fields=["parent", *fields],
		**kw,
	)


MAX_QUERY_LENGTH = 100


def search(category: str | None = None, area: str | None = None, query: str | None = None) -> list[dict]:
	"""Approved providers (optionally whose business name contains ``query``) with their categories and
	lowest price, in three queries."""
	filters = [["status", "=", "Approved"]]
	query = " ".join((query or "").split())[:MAX_QUERY_LENGTH]
	if query:
		filters.append(["business_name", "like", f"%{query}%"])
	if category:
		filters.append(["Service Provider Category", "service_category", "=", category])
	if area:
		filters.append(["area", "=", area])
	providers = frappe.get_all(
		"Service Provider",
		filters=filters,
		fields=list(CARD_FIELDS),
		order_by="business_name asc",
		distinct=True,
	)
	names = [p.name for p in providers]
	lowest = {
		row.parent: row.low
		for row in _children(
			"Service Provider Rate", names, [{"MIN": "amount", "as": "low"}], group_by="parent"
		)
	}
	categories: dict[str, list[str]] = {}
	for row in _children("Service Provider Category", names, ["service_category"], order_by="idx asc"):
		categories.setdefault(row.parent, []).append(row.service_category)
	for p in providers:
		p.price_from = lowest.get(p.name)
		p.categories = categories.get(p.name, [])
	return providers


def count() -> dict:
	"""Number of approved providers, and of each category that has any (largest first)."""
	names = frappe.get_all("Service Provider", filters={"status": "Approved"}, pluck="name")
	by_category = Counter(
		row.service_category for row in _children("Service Provider Category", names, ["service_category"])
	)
	return {
		"total": len(names),
		"categories": [
			{"name": name, "count": n}
			for name, n in sorted(by_category.items(), key=lambda item: (-item[1], item[0]))
		],
	}


def detail(name: str) -> dict | None:
	doc = frappe.get_doc("Service Provider", name)
	if doc.status != "Approved":
		return None
	return {
		**{f: doc.get(f) for f in DETAIL_FIELDS},
		"categories": doc.category_names(),
		"rates": [{f: r.get(f) for f in ("service", "breed", "amount")} for r in doc.rates],
		"hours": [{f: h.get(f) for f in ("day", "opens_at", "closes_at", "is_closed")} for h in doc.hours],
	}
