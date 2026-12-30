"""Install/migrate hooks."""

import frappe

from pyaarepets.api.support import ISSUE_TYPES
from pyaarepets.services import emails, push
from pyaarepets.services.accounts import END_USER_ROLES, STAFF_ROLES

_IDENTITY = ("Owner identity", "PAN, passport, driving licence or masked Aadhaar", "Until printed expiry")
_REGISTRATION = ("Business registration", "GST, Udyam or Shop & Establishment", "3 years")
_ADDRESS = ("Address proof", "Dated within the last 3 months", "≤ 3 months old")
_PREMISES = ("Premises photos", "At least 3: outside, reception, service area", "12 months")
# Pilot categories and evidence checklists from design v3.1 (AD-10). Admins edit them in Desk;
# this only creates the ones that are missing. Checklist wording is provisional (founder review).
SERVICE_CATEGORIES = (
	(
		"Vet clinic",
		"પશુ ક્લિનિક",
		[
			_IDENTITY,
			_REGISTRATION,
			_ADDRESS,
			_PREMISES,
			(
				"Veterinary registration",
				"Veterinary council registration for each vet",
				"Until printed expiry",
			),
		],
	),
	("Grooming", "ગ્રૂમિંગ", [_IDENTITY, _REGISTRATION, _ADDRESS, _PREMISES]),
	(
		"Boarding & day-care",
		"બોર્ડિંગ અને ડે-કેર",
		[
			_IDENTITY,
			_REGISTRATION,
			_ADDRESS,
			_PREMISES,
			("SMC licence", "Surat Municipal Corporation licence for the premises", "Until printed expiry"),
		],
	),
	(
		"Training",
		"તાલીમ",
		[_IDENTITY, ("Training certificate", "Trainer certificate or course record", "3 years")],
	),
	("Walking & sitting", "વૉકિંગ અને સિટિંગ", [_IDENTITY, _ADDRESS]),
)
# Starting services per category, so businesses can fill their rate card. Staff edit them in Desk.
DEFAULT_SERVICES = {
	"Vet clinic": ("Consultation", "Vaccination", "Deworming", "Health check-up"),
	"Grooming": ("Bath and dry", "Full groom", "Nail trim", "Ear cleaning"),
	"Boarding & day-care": ("Overnight boarding", "Day-care"),
	"Training": ("Basic obedience", "Puppy training"),
	"Walking & sitting": ("Dog walk", "Pet sitting visit"),
}
# Common breeds in India, so parents can pick one. Staff edit the list in Desk.
DEFAULT_BREEDS = {
	"Dog": (
		"Labrador Retriever",
		"Golden Retriever",
		"German Shepherd",
		"Beagle",
		"Pug",
		"Shih Tzu",
		"Pomeranian",
		"Rottweiler",
		"Dobermann",
		"Dachshund",
		"Siberian Husky",
		"Boxer",
		"Great Dane",
		"Cocker Spaniel",
		"Lhasa Apso",
		"Maltese",
		"Chihuahua",
		"French Bulldog",
		"English Bulldog",
		"Saint Bernard",
		"Dalmatian",
		"Border Collie",
		"Poodle",
		"Yorkshire Terrier",
		"Belgian Malinois",
		"Indian Spitz",
		"Indie (Indian Pariah)",
		"Rajapalayam",
		"Mudhol Hound",
		"Mixed breed dog",
	),
	"Cat": (
		"Indian domestic cat",
		"Persian",
		"Siamese",
		"Maine Coon",
		"Bengal",
		"British Shorthair",
		"Ragdoll",
		"Himalayan",
		"Mixed breed cat",
	),
}
CHECKLIST_VERSION = "v2027-01"
PASSWORD_RESET_LIMIT = 10


def ensure_roles() -> None:
	for roles, desk_access in ((END_USER_ROLES, 0), (STAFF_ROLES, 1)):
		for role in roles:
			if not frappe.db.exists("Role", role):
				frappe.get_doc({"doctype": "Role", "role_name": role, "desk_access": desk_access}).insert()


def hide_erpnext_email_footer() -> None:
	"""Emails are PyaarePets-branded: turn off Frappe's standard footer ("Sent via ERPNext").

	Uses Frappe's own System Settings > Disable Standard Email Footer. Frappe reads it from
	defaults (System Settings copies its fields there on save), so both are set.
	"""
	frappe.db.set_single_value("System Settings", "disable_standard_email_footer", 1)
	frappe.db.set_default("disable_standard_email_footer", 1)


def ensure_issue_types() -> None:
	"""ERPNext Issue Types used by Help & support and listing reports."""
	for issue_type in ISSUE_TYPES:
		if not frappe.db.exists("Issue Type", issue_type):
			frappe.get_doc({"doctype": "Issue Type", "__newname": issue_type}).insert()


def ensure_service_categories() -> None:
	for order, (name, name_gu, evidence) in enumerate(SERVICE_CATEGORIES, start=1):
		if frappe.db.exists("Service Category", name):
			continue
		frappe.get_doc(
			{
				"doctype": "Service Category",
				"category_name": name,
				"category_name_gu": name_gu,
				"sort_order": order,
				"checklist_version": CHECKLIST_VERSION,
				"evidence": [
					{"evidence_name": n, "description": d, "validity": v, "is_mandatory": 1}
					for n, d, v in evidence
				],
			}
		).insert()


def add_default_services() -> None:
	"""Once, at install: the starting services. Not re-run on migrate, so services staff delete stay deleted."""
	for category, services in DEFAULT_SERVICES.items():
		for service in services:
			if frappe.db.exists("Service Category", category) and not frappe.db.exists("Service", service):
				frappe.get_doc({"doctype": "Service", "service_name": service, "category": category}).insert()


def ensure_issue_permissions() -> None:
	"""Let Pet Parents and businesses raise and read their own support Issues (narrowed in permissions.py)."""
	from frappe.permissions import add_permission, update_permission_property

	for role in END_USER_ROLES:
		if not frappe.db.exists("Custom DocPerm", {"parent": "Issue", "role": role, "permlevel": 0}):
			add_permission("Issue", role, 0)
		update_permission_property("Issue", role, 0, "create", 1)


NEW_CATEGORIES = ("Pet shop", "Pet transport", "Pet adoption", "Pet breeding", "Other pet services")
SUBCATEGORIES = {
	"Pet shop": ("Retail pet shop", "Pet food store", "Pet accessories"),
	"Vet clinic": ("Veterinary clinic", "Individual veterinarian", "Emergency vet"),
	"Grooming": ("Grooming salon", "Mobile groomer"),
	"Boarding & day-care": ("Pet hotel", "Home boarding", "Day-care centre"),
	"Training": ("Obedience training", "Behavioural training", "Puppy training"),
	"Walking & sitting": ("Dog walker", "Walking agency", "Pet sitter"),
	"Pet transport": ("Pet taxi", "Intercity transport"),
	"Pet adoption": ("NGO", "Shelter", "Adoption centre"),
	"Other pet services": ("Pet photography", "Pet insurance", "Physiotherapy", "Cremation"),
}
OPTIONAL_DOCUMENTS = ("PAN card", "GST certificate", "Shop & Establishment licence", "Cancelled cheque")


def ensure_onboarding_masters() -> None:
	for order, name in enumerate(NEW_CATEGORIES, start=10):
		if not frappe.db.exists("Service Category", name):
			# Breeder listings stay switched off until the legal check is done.
			doc = {"doctype": "Service Category", "category_name": name, "sort_order": order}
			doc["is_active"] = 0 if name == "Pet breeding" else 1
			doc["evidence"] = [{"evidence_name": "Owner identity", "is_mandatory": 1}]
			frappe.get_doc(doc).insert(ignore_permissions=True)
	for category, names in SUBCATEGORIES.items():
		for name in names:
			if frappe.db.exists("Service Category", category) and not frappe.db.exists("Service Subcategory", name):
				frappe.get_doc(
					{"doctype": "Service Subcategory", "subcategory_name": name, "category": category}
				).insert(ignore_permissions=True)


def add_optional_documents() -> None:
	for category in frappe.get_all("Service Category", pluck="name"):
		doc = frappe.get_doc("Service Category", category)
		have = {row.evidence_name for row in doc.evidence}
		for name in OPTIONAL_DOCUMENTS:
			if name not in have:
				doc.append("evidence", {"evidence_name": name, "is_mandatory": 0})
		doc.save(ignore_permissions=True)


CATEGORY_QUESTIONS = {
	"Vet clinic": {"Yes/No": ("Diagnostic facilities", "Vaccination", "Surgery facilities")},
	"Grooming": {"Yes/No": ("Bath", "Haircut", "Nail trimming", "Ear cleaning", "De-shedding")},
	"Boarding & day-care": {
		"Yes/No": ("Dog accommodation", "Cat accommodation", "Outdoor play area", "Medication assistance"),
		"Text": ("Emergency vet tie-up", "Vaccination and behaviour requirements"),
	},
	"Training": {"Yes/No": ("Aggression management", "Home training"), "Text": ("Trainer name", "Certifications")},
	"Walking & sitting": {"Text": ("Walk duration and packages", "Emergency contact process")},
}


def add_category_questions() -> None:
	"""Seeds the client's questions; admins can change them on the Service Category."""
	for category, groups in CATEGORY_QUESTIONS.items():
		if not frappe.db.exists("Service Category", category):
			continue
		doc = frappe.get_doc("Service Category", category)
		have = {row.question for row in doc.questions}
		for answer_type, questions in groups.items():
			for question in questions:
				if question not in have:
					row = {"question": question, "answer_type": answer_type, "show_to_parents": 1}
					doc.append("questions", row)
		doc.save(ignore_permissions=True)


def ensure_records() -> None:
	ensure_roles()
	ensure_issue_types()
	ensure_issue_permissions()
	ensure_service_categories()
	push.ensure_keys()
	emails.ensure_email_templates()


def set_password_reset_limit() -> None:
	"""Allow 10 password reset links per hour (Frappe's default of 3 locks out real users)."""
	frappe.db.set_single_value("System Settings", "password_reset_limit", PASSWORD_RESET_LIMIT)


def before_install() -> None:
	ensure_roles()


def add_default_breeds() -> None:
	"""Once, at install: the starting breed list. Not re-run on migrate, so breeds staff delete stay deleted."""
	for species, breeds in DEFAULT_BREEDS.items():
		for breed in breeds:
			if not frappe.db.exists("Breed", breed):
				frappe.get_doc({"doctype": "Breed", "breed_name": breed, "species": species}).insert()


def after_install() -> None:
	ensure_records()
	ensure_onboarding_masters()
	add_optional_documents()
	add_category_questions()
	add_default_services()
	add_default_breeds()
	# Pet Parent signup happens only through the PyaarePets email-OTP flow. Disable Frappe's
	# website/OAuth self-signup so nobody can create an account by another route. Existing users
	# can still log in with email/password or Google.
	frappe.db.set_single_value("Website Settings", "disable_signup", 1)
	hide_erpnext_email_footer()
	set_password_reset_limit()


def after_migrate() -> None:
	ensure_records()
	hide_erpnext_email_footer()
