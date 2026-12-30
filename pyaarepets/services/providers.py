"""Public provider listings: approved providers only, and no private data."""

import frappe
from frappe.utils import today

from pyaarepets.providers.doctype.service_provider.service_provider import category_questions

CARD_FIELDS = ("name", "business_name", "area", "accepting_enquiries")
DETAIL_FIELDS = (*CARD_FIELDS, "areas_served", "phone", "description", "photo", "verified_on",
	"whatsapp", "website", "instagram", "facebook", "home_visit", "doorstep_delivery", "store_pickup", "landmark", "service_radius_km",
	"latitude", "longitude", "consultation_fee", "online_consultation", "emergency_service")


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
	# Hidden services and "custom quote" rows (no amount) never set the "From" price.
	lowest = {
		row.parent: row.low
		for row in frappe.get_all(
			"Service Provider Rate",
			filters={"parent": ("in", names or [""]), "is_inactive": 0, "amount": (">", 0)},
			fields=["parent", {"MIN": "amount", "as": "low"}],
			group_by="parent",
		)
	}
	categories: dict[str, list[str]] = {}
	for row in _children("Service Provider Category", names, ["service_category"], order_by="idx asc"):
		categories.setdefault(row.parent, []).append(row.service_category)
	expired = set(
		frappe.get_all(
			"Service Provider Evidence",
			filters={"parent": ("in", names or [""]), "is_mandatory": 1, "expires_on": ("<", today())},
			pluck="parent",
		)
	)
	for p in providers:
		p.verified = p.name not in expired
		p.price_from = lowest.get(p.name)
		p.categories = categories.get(p.name, [])
	return providers


PUBLIC_RATE_FIELDS = (
	"service", "breed", "amount", "price_type", "pet_type", "duration_minutes", "description", "home_service",
)


def public_answers(doc) -> list[dict]:
	shown = {(q.parent, q.question) for q in category_questions(doc.category_names()) if q.show_to_parents}
	return [
		{"question": r.question, "answer": r.answer}
		for r in doc.answers
		if r.answer and (r.category, r.question) in shown
	]


def other_branches(doc) -> list[dict]:
	"""Approved listings of the same business, apart from this one."""
	main = doc.main_business or doc.name
	return frappe.get_all(
		"Service Provider",
		filters={"status": "Approved", "name": ("!=", doc.name)},
		or_filters={"name": main, "main_business": main},
		fields=["name", "business_name", "area"],
		order_by="area asc",
	)


def detail(name: str) -> dict | None:
	doc = frappe.get_doc("Service Provider", name)
	if doc.status != "Approved":
		return None
	return {
		**{f: doc.get(f) for f in DETAIL_FIELDS},
		"verified_on": None if doc.has_expired_documents() else doc.verified_on,
		"categories": doc.category_names(),
		"other_branches": other_branches(doc),
		"answers": public_answers(doc),
		"subcategories": [row.service_subcategory for row in doc.subcategories],
		"gallery": [row.image for row in doc.gallery],
		"rates": [{f: r.get(f) for f in PUBLIC_RATE_FIELDS} for r in doc.rates if not r.is_inactive],
		"holidays": [
			{"holiday_date": h.holiday_date, "reason": h.reason}
			for h in sorted(doc.holidays, key=lambda h: str(h.holiday_date))
			if str(h.holiday_date) >= today()
		],
		"hours": [{f: h.get(f) for f in ("day", "opens_at", "closes_at", "is_closed", "break_from", "break_to")} for h in doc.hours],
	}
