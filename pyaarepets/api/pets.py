"""Pets API for the logged-in Pet Parent: home, pets, health records, documents and reminders.

Every read goes through ``frappe.get_list`` / ``check_permission`` so the record-level hooks in
``pyaarepets.permissions`` decide what each user can see. See docs/08_API_DOCUMENTATION.md.
"""

import frappe
from frappe import _
from frappe.utils import add_days, today

from pyaarepets.services.accounts import get_my_pet_parent
from pyaarepets.utils.pets import completeness

PET_FIELDS = (
	"name",
	"pet_name",
	"species",
	"breed",
	"sex",
	"date_of_birth",
	"sterilised",
	"microchip_id",
	"photo",
	"status",
)
EDITABLE_PET_FIELDS = (
	"pet_name",
	"species",
	"breed",
	"sex",
	"date_of_birth",
	"sterilised",
	"microchip_id",
	"photo",
)
RECORD_FIELDS = (
	"name",
	"pet",
	"record_type",
	"title",
	"record_date",
	"weight_kg",
	"clinic_or_vet",
	"next_due_date",
	"notes",
	"attachment",
)
REMINDER_FIELDS = ("name", "pet", "title", "due_date", "status", "completed_on", "health_record")
FILE_FIELDS = (
	"name",
	"file_name",
	"file_url",
	"file_size",
	"creation",
	"attached_to_doctype",
	"attached_to_name",
)
SNOOZE_DAYS = (1, 3, 7)
DUE_SOON_DAYS = 30


def _get_owned(doctype: str, name: str, ptype: str = "read"):
	doc = frappe.get_doc(doctype, name)
	doc.check_permission(ptype)
	return doc


def _pet_summaries(pets: list[dict]) -> list[dict]:
	"""Add completeness and the latest weight to each pet, with one query for all of them."""
	if not pets:
		return []
	names = [p.name for p in pets]
	records = frappe.get_list(
		"Pet Health Record",
		filters={"pet": ("in", names)},
		fields=["pet", "record_type", "record_date", "weight_kg"],
		order_by="record_date desc",
	)
	for pet in pets:
		mine = [r for r in records if r.pet == pet.name]
		pet.completeness, pet.missing = completeness(pet, {r.record_type for r in mine})
		weight = next((r for r in mine if r.record_type == "Weight"), None)
		pet.weight_kg = weight.weight_kg if weight else None
		pet.weight_on = weight.record_date if weight else None
	return pets


def _list_pets(include_archived: bool = False) -> list[dict]:
	filters = {} if include_archived else {"status": "Active"}
	return frappe.get_list("Pet", filters=filters, fields=list(PET_FIELDS), order_by="creation asc")


# Home (PP-02) -----------------------------------------------------------------------------------


@frappe.whitelist(methods=["GET"])
def get_home():
	parent = get_my_pet_parent()
	enquiry = frappe.get_list(
		"Service Enquiry",
		filters={"pet_parent": parent.name, "status": "Appointment Proposed"},
		fields=["name", "service_provider", "service_name", "pet", "appointment_on", "status"],
		order_by="modified desc",
		limit=1,
	)
	if enquiry:
		enquiry[0].provider_name = frappe.db.get_value(
			"Service Provider", enquiry[0].service_provider, "business_name"
		)
	return {
		"first_name": parent.full_name.split()[0],
		"city": parent.city,
		"pets": _pet_summaries(_list_pets()),
		"due_reminders": frappe.get_list(
			"Pet Reminder",
			filters={
				"status": ("in", ("Upcoming", "Snoozed")),
				"due_date": ("<=", add_days(today(), DUE_SOON_DAYS)),
			},
			fields=list(REMINDER_FIELDS),
			order_by="due_date asc",
			limit=3,
		),
		"enquiry_update": enquiry[0] if enquiry else None,
		"unread_notifications": frappe.db.count("Notification Log", {"for_user": parent.user, "read": 0}),
	}


# Pets (PP-03, PP-04) ----------------------------------------------------------------------------


@frappe.whitelist(methods=["GET"])
def list_pets(include_archived: bool = False):
	get_my_pet_parent()
	return _pet_summaries(_list_pets(include_archived))


@frappe.whitelist(methods=["GET"])
def get_pet(name: str):
	pet = _get_owned("Pet", name)
	return _pet_summaries([frappe._dict({f: pet.get(f) for f in PET_FIELDS})])[0]


@frappe.whitelist(methods=["POST"])
def save_pet(name: str | None = None, **values):
	"""Create a pet (no ``name``) or update one. Only the profile fields can be set here."""
	parent = get_my_pet_parent()
	changes = {f: values[f] for f in EDITABLE_PET_FIELDS if f in values}
	if name:
		pet = _get_owned("Pet", name, "write")
		pet.update(changes)
		pet.save()
	else:
		pet = frappe.get_doc({"doctype": "Pet", "pet_parent": parent.name, **changes}).insert()
	return get_pet(pet.name)


@frappe.whitelist(methods=["POST"])
def set_pet_status(name: str, status: str):
	"""Archive or restore a pet (PP-04)."""
	if status not in ("Active", "Archived"):
		frappe.throw(_("Unknown status."))
	pet = _get_owned("Pet", name, "write")
	pet.status = status
	pet.save()
	return get_pet(pet.name)


@frappe.whitelist(methods=["POST"])
def delete_pet(name: str):
	"""Delete a pet with its records, reminders and passport links (PP-04)."""
	_get_owned("Pet", name, "delete")
	frappe.delete_doc("Pet", name)
	return {"ok": True}


# Health records (PP-05, PP-06) ------------------------------------------------------------------


@frappe.whitelist(methods=["GET"])
def list_records(pet: str, record_type: str | None = None):
	_get_owned("Pet", pet)
	filters = {"pet": pet}
	if record_type:
		filters["record_type"] = record_type
	return frappe.get_list(
		"Pet Health Record", filters=filters, fields=list(RECORD_FIELDS), order_by="record_date desc"
	)


@frappe.whitelist(methods=["POST"])
def add_record(
	pet: str,
	record_type: str,
	title: str,
	record_date: str,
	weight_kg: float | None = None,
	clinic_or_vet: str | None = None,
	next_due_date: str | None = None,
	notes: str | None = None,
	attachment: str | None = None,
	remind: bool = False,
):
	"""Add a health record. With ``remind`` and a next-due date, also create a reminder (PP-06)."""
	_get_owned("Pet", pet, "write")
	record = frappe.get_doc(
		{
			"doctype": "Pet Health Record",
			"pet": pet,
			"record_type": record_type,
			"title": title,
			"record_date": record_date,
			"weight_kg": weight_kg,
			"clinic_or_vet": clinic_or_vet,
			"next_due_date": next_due_date or None,
			"notes": notes,
			"attachment": attachment,
		}
	).insert()
	if remind and record.next_due_date:
		frappe.get_doc(
			{
				"doctype": "Pet Reminder",
				"pet": pet,
				"title": record.title,
				"due_date": record.next_due_date,
				"health_record": record.name,
			}
		).insert()
	return {f: record.get(f) for f in RECORD_FIELDS}


@frappe.whitelist(methods=["POST"])
def delete_record(name: str):
	_get_owned("Pet Health Record", name, "delete")
	frappe.delete_doc("Pet Health Record", name)
	return {"ok": True}


# Documents (PP-07): private Frappe Files attached to the pet or its records ---------------------


@frappe.whitelist(methods=["GET"])
def list_documents(pet: str):
	"""Upload with Frappe's standard ``upload_file`` (doctype=Pet, docname=<pet>, is_private=1)."""
	_get_owned("Pet", pet)
	records = frappe.get_list("Pet Health Record", filters={"pet": pet}, pluck="name")
	attached = [["Pet", "=", pet]] + ([["Pet Health Record", "in", records]] if records else [])
	files = []
	for doctype, op, value in attached:
		files += frappe.get_all(
			"File",
			filters={"attached_to_doctype": doctype, "attached_to_name": (op, value), "is_private": 1},
			fields=list(FILE_FIELDS),
		)
	return sorted(files, key=lambda f: f.creation, reverse=True)


@frappe.whitelist(methods=["POST"])
def delete_document(name: str):
	file = frappe.get_doc("File", name)
	if file.attached_to_doctype not in ("Pet", "Pet Health Record"):
		frappe.throw(_("Not a pet document."), frappe.PermissionError)
	_get_owned(file.attached_to_doctype, file.attached_to_name, "write")
	file.delete(ignore_permissions=True)
	return {"ok": True}


# Reminders (PP-08) ------------------------------------------------------------------------------


@frappe.whitelist(methods=["GET"])
def list_reminders(status: str = "Upcoming"):
	get_my_pet_parent()
	return frappe.get_list(
		"Pet Reminder",
		filters={"status": status},
		fields=list(REMINDER_FIELDS),
		order_by="due_date desc" if status == "Done" else "due_date asc",
	)


@frappe.whitelist(methods=["POST"])
def save_reminder(title: str, due_date: str, pet: str | None = None, name: str | None = None):
	"""Create a reminder for ``pet`` or edit reminder ``name``."""
	if name:
		reminder = _get_owned("Pet Reminder", name, "write")
		reminder.update({"title": title, "due_date": due_date})
		reminder.save()
	else:
		_get_owned("Pet", pet, "write")
		reminder = frappe.get_doc(
			{"doctype": "Pet Reminder", "pet": pet, "title": title, "due_date": due_date}
		).insert()
	return {f: reminder.get(f) for f in REMINDER_FIELDS}


@frappe.whitelist(methods=["POST"])
def set_reminder_status(name: str, status: str, snooze_days: int | None = None):
	"""Mark done, undo (back to Upcoming) or snooze by 1, 3 or 7 days."""
	reminder = _get_owned("Pet Reminder", name, "write")
	if status == "Snoozed":
		if snooze_days not in SNOOZE_DAYS:
			frappe.throw(_("Snooze for 1, 3 or 7 days."))
		reminder.due_date = add_days(max(str(reminder.due_date), today()), snooze_days)
	elif status not in ("Upcoming", "Done"):
		frappe.throw(_("Unknown status."))
	reminder.status = status
	reminder.save()
	return {f: reminder.get(f) for f in REMINDER_FIELDS}


@frappe.whitelist(methods=["POST"])
def delete_reminder(name: str):
	_get_owned("Pet Reminder", name, "delete")
	frappe.delete_doc("Pet Reminder", name)
	return {"ok": True}
