"""Home dashboard for the logged-in Pet Parent. Pets, records, reminders and documents use the REST API."""

import frappe
from frappe.utils import add_days, today

from pyaarepets.services import pet_photos
from pyaarepets.services.accounts import get_my_pet_parent

PET_FIELDS = (
	"name",
	"pet_name",
	"species",
	"breed",
	"sex",
	"date_of_birth",
	"photo",
	"completeness",
	"latest_weight_kg",
)
# The linked record's type picks the reminder's icon in the app.
REMINDER_FIELDS = (
	"name",
	"pet",
	"title",
	"due_date",
	"status",
	"completed_on",
	"health_record",
	"health_record.record_type as record_type",
)
DUE_SOON_DAYS = 30


@frappe.whitelist(methods=["GET"])
def get_home():
	parent = get_my_pet_parent()
	enquiry = frappe.get_list(
		"Service Enquiry",
		filters={"status": "Appointment Proposed"},
		fields=["name", "provider_name", "service", "pet_name", "appointment_on"],
		order_by="modified desc",
		limit=1,
	)
	return {
		"first_name": parent.full_name.split()[0],
		"city": parent.city,
		"pets": frappe.get_list("Pet", fields=list(PET_FIELDS), order_by="creation asc"),
		"due_reminders": frappe.get_list(
			"Pet Reminder",
			filters={"status": ("!=", "Done"), "due_date": ("<=", add_days(today(), DUE_SOON_DAYS))},
			fields=list(REMINDER_FIELDS),
			order_by="due_date asc",
			limit=3,
		),
		"enquiry_update": enquiry[0] if enquiry else None,
		"unread_notifications": frappe.db.count("Notification Log", {"for_user": parent.user, "read": 0}),
	}


@frappe.whitelist(methods=["GET"])
def get_delete_summary(pet: str):
	"""What deleting ``pet`` removes, so the app can show it before the owner confirms."""
	doc = frappe.get_doc("Pet", pet)
	doc.check_permission("delete")
	records = frappe.get_all("Pet Health Record", filters={"pet": pet}, pluck="name")
	return {
		"records": len(records),
		"reminders": frappe.db.count("Pet Reminder", {"pet": pet}),
		"passport_links": frappe.db.count("Pet Passport Share", {"pet": pet}),
		"files": frappe.db.count(
			"File",
			{
				"attached_to_doctype": ("in", ["Pet", "Pet Health Record"]),
				"attached_to_name": ("in", [pet, *records]),
			},
		),
		"enquiries": frappe.db.count("Service Enquiry", {"pet": pet}),
	}


@frappe.whitelist(methods=["POST"])
def set_profile_photo(pet: str, file: str):
	"""Use one of the pet's photos as its profile photo."""
	return {"photo": pet_photos.set_profile_photo(pet, file)}
