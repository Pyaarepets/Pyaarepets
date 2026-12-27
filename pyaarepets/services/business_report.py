"""Enquiry and appointment numbers for one business: its dashboard and its report.

Enquiries count by the day they came in; appointments, completed visits and no-shows by the
appointment day. Dates are in the site's time zone (India time).
"""

from collections import Counter

import frappe
from frappe import _
from frappe.utils import add_days, add_months, get_first_day, get_last_day, getdate, nowdate

BOOKED = frozenset({"Confirmed", "Completed", "No Show"})
NOT_GIVEN = "Not given"
UPCOMING_DAYS = 30
TOP_SERVICES = 3


def scope(user: str, business: str | None = None, **filters) -> dict:
	"""Always limited to the signed-in owner; ``business`` narrows to one branch."""
	return {"provider_user": user, **filters, **({"service_provider": business} if business else {})}


def branch_areas(user: str) -> dict:
	"""Business id to area, for owners with more than one branch."""
	rows = frappe.get_all("Service Provider", filters={"user": user}, fields=["name", "area"])
	return {r.name: r.area for r in rows} if len(rows) > 1 else {}


def load(user: str, from_date, to_date, business: str | None = None) -> list[dict]:
	"""The business's enquiries received, or with an appointment, between the two dates (inclusive)."""
	window = ["between", [str(from_date), str(to_date)]]
	enquiries = frappe.get_list(
		"Service Enquiry",
		filters=scope(user, business),
		or_filters={"creation": window, "appointment_on": window},
		fields=["name", "pet", "pet_name", "pet_parent", "service", "status", "creation", "appointment_on", "service_provider"],
		order_by="creation desc",
	)
	return with_pet_and_parent(user, enquiries)


def waiting_for_reply(user: str, business: str | None = None) -> list[dict]:
	"""Enquiries the business hasn't answered yet, oldest first."""
	enquiries = frappe.get_list(
		"Service Enquiry",
		filters=scope(user, business, status="Submitted"),
		fields=["name", "pet", "pet_name", "pet_parent", "service", "status", "creation", "appointment_on", "service_provider"],
		order_by="creation asc",
	)
	return with_pet_and_parent(user, enquiries)


def with_pet_and_parent(user: str, enquiries: list[dict]) -> list[dict]:
	"""Report rows: the enquiry plus the pet's species and breed and the parent's name."""
	pets = by_name("Pet", {e.pet for e in enquiries if e.pet}, ["name", "species", "breed"])
	parents = by_name("Pet Parent", {e.pet_parent for e in enquiries if e.pet_parent}, ["name", "full_name"])
	areas = branch_areas(user)
	rows = []
	for e in enquiries:
		pet = pets.get(e.pet) or frappe._dict()
		parent = parents.get(e.pet_parent)
		rows.append(
			frappe._dict(
				name=e.name,
				branch=areas.get(e.service_provider),
				pet_name=e.pet_name,
				parent_name=parent.full_name if parent else _("Deleted account"),
				species=pet.species,
				breed=pet.breed,
				service=e.service,
				status=e.status,
				received=e.creation,
				appointment_on=e.appointment_on,
			)
		)
	return rows


def by_name(doctype: str, names: set, fields: list) -> dict:
	"""Rows shared with this provider through its enquiries (the enquiries are permission-checked)."""
	return {r.name: r for r in frappe.get_all(doctype, filters={"name": ("in", list(names))}, fields=fields)}


def matches(row: dict, status=None, service=None, species=None, breed=None) -> bool:
	"""True when the row passes every filter given; "Not given" matches an empty service or breed."""
	wanted = {"status": status, "service": service, "species": species, "breed": breed}
	return all(not value or (row[key] or NOT_GIVEN) == value for key, value in wanted.items())


def summarize(rows: list[dict], from_date, to_date) -> dict:
	"""Totals, conversion and breakdowns (by month, service and breed) for the period."""
	start, end = getdate(from_date), getdate(to_date)

	def received(r):
		return start <= getdate(r.received) <= end

	def booked(r):
		return r.status in BOOKED and r.appointment_on and start <= getdate(r.appointment_on) <= end

	new = [r for r in rows if received(r)]
	appointments = [r for r in rows if booked(r)]
	summary = {
		"enquiries": len(new),
		"appointments": len(appointments),
		"completed": sum(r.status == "Completed" for r in appointments),
		"no_shows": sum(r.status == "No Show" for r in appointments),
		"declined": sum(r.status == "Declined" for r in new),
		"cancelled": sum(r.status == "Cancelled" for r in new),
		"converted": sum(r.status in BOOKED for r in new),
	}
	return {
		"summary": summary,
		"by_month": _by_month(new, appointments, start, end),
		"by_service": _breakdown(new, appointments, lambda r: r.service or NOT_GIVEN),
		"by_breed": _breakdown(new, appointments, _breed_label),
		"by_branch": _breakdown(new, appointments, lambda r: r.get("branch") or NOT_GIVEN),
	}


def _breed_label(row: dict) -> str:
	return f"{row.breed} ({row.species})" if row.breed and row.species else row.breed or NOT_GIVEN


def _breakdown(new: list, appointments: list, key) -> list[dict]:
	"""Enquiries and appointments per key, most enquiries first."""
	enquiries, booked = Counter(key(r) for r in new), Counter(key(r) for r in appointments)
	labels = sorted(enquiries.keys() | booked.keys(), key=lambda k: (-enquiries[k], -booked[k], k))
	return [{"label": k, "enquiries": enquiries[k], "appointments": booked[k]} for k in labels]


def _by_month(new: list, appointments: list, start, end) -> list[dict]:
	"""One row per calendar month in the period, newest first."""

	def month(value):
		return str(getdate(value))[:7]

	months, current = [], get_first_day(start)
	while current <= end:
		months.append(str(current)[:7])
		current = add_months(current, 1)
	received, booked = (
		Counter(month(r.received) for r in new),
		Counter(month(r.appointment_on) for r in appointments),
	)
	done = Counter(month(r.appointment_on) for r in appointments if r.status == "Completed")
	missed = Counter(month(r.appointment_on) for r in appointments if r.status == "No Show")
	return [
		{
			"month": m,
			"enquiries": received[m],
			"appointments": booked[m],
			"completed": done[m],
			"no_shows": missed[m],
		}
		for m in reversed(months)
	]


def report(user: str, from_date, to_date, business: str | None = None, **filters) -> dict:
	"""The report for a period: filter choices, totals, breakdowns and every matching enquiry."""
	if getdate(from_date) > getdate(to_date):
		frappe.throw(_("The start date must be on or before the end date."))
	rows = load(user, from_date, to_date, business)
	options = {
		key: sorted({r[key] or NOT_GIVEN for r in rows}) for key in ("status", "service", "species", "breed")
	}
	rows = [r for r in rows if matches(r, **filters)]
	return {**summarize(rows, from_date, to_date), "rows": rows, "options": options}


def dashboard(user: str, business: str | None = None) -> dict:
	"""Today, this month against last month, and the next 30 days of appointments."""
	today = getdate(nowdate())
	month_start, last_month_start = get_first_day(today), get_first_day(add_months(today, -1))
	last_day = add_days(today, UPCOMING_DAYS)
	rows = load(user, last_month_start, last_day, business)
	this_month = summarize(rows, month_start, get_last_day(today))
	confirmed = sorted(
		(
			r
			for r in rows
			if r.status == "Confirmed" and r.appointment_on and today <= getdate(r.appointment_on) <= last_day
		),
		key=lambda r: r.appointment_on,
	)
	return {
		"today": {
			"appointments": [r for r in confirmed if getdate(r.appointment_on) == today],
			"new": sum(getdate(r.received) == today for r in rows),
			"waiting": waiting_for_reply(user, business),
		},
		"month": this_month["summary"],
		"last_month": summarize(rows, last_month_start, get_last_day(last_month_start))["summary"],
		"top_services": [s for s in this_month["by_service"] if s["enquiries"]][:TOP_SERVICES],
		"upcoming": [r for r in confirmed if getdate(r.appointment_on) > today],
	}
