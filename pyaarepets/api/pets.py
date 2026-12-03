"""Home dashboard for the logged-in Pet Parent. Pets, records, reminders and documents use the REST API."""

import frappe
from frappe.utils import add_days, today

from pyaarepets.services.accounts import get_my_pet_parent

PET_FIELDS = (
	"name",
	"pet_name",
	"species",
	"breed",
	"sex",
	"date_of_birth",
	"photo",
	"status",
	"completeness",
	"latest_weight_kg",
)
REMINDER_FIELDS = ("name", "pet", "title", "due_date", "status", "completed_on", "health_record")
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
		"pets": frappe.get_list(
			"Pet", filters={"status": "Active"}, fields=list(PET_FIELDS), order_by="creation asc"
		),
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
