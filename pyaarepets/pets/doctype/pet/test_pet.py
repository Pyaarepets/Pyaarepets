# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.api.pets import get_delete_summary
from pyaarepets.tests.utils import make_pet, make_pet_parent, make_provider, make_record, pet_parent_name

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, Pet Parents, Pets and providers are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Pet Parent"]


class IntegrationTestPet(IntegrationTestCase):
	"""
	Integration tests for Pet.
	Use this class for testing interactions between multiple components.
	"""

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_naming_and_defaults(self):
		pet = frappe.get_doc("Pet", make_pet(make_pet_parent(), pet_name="  Milo   Boy "))
		self.assertRegex(pet.name, r"^PET-\d{4}-\d{5}$")
		self.assertEqual(pet.pet_name, "Milo Boy")
		self.assertEqual(pet.sex, "Unknown")

	def test_validation(self):
		user = make_pet_parent()
		for values in (
			{"pet_name": " "},
			{"pet_name": "x" * 41},
			{"date_of_birth": add_days(today(), 1)},
			{"microchip_id": "12-34"},
			{"species": "Dragon"},
		):
			with self.subTest(values=values), self.assertRaises(frappe.ValidationError):
				make_pet(user, **values)

	def test_owner_only_access(self):
		owner, other = make_pet_parent(), make_pet_parent()
		pet = make_pet(owner)
		frappe.set_user(owner)
		self.assertEqual(frappe.get_list("Pet", pluck="name"), [pet])
		frappe.get_doc("Pet", pet).check_permission("write")
		frappe.set_user(other)
		self.assertEqual(frappe.get_list("Pet", pluck="name"), [])
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Pet", pet).check_permission("read")

	def test_cannot_create_pet_for_another_parent(self):
		owner, other = make_pet_parent(), make_pet_parent()
		frappe.set_user(other)
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc(
				{"doctype": "Pet", "pet_parent": pet_parent_name(owner), "pet_name": "X", "species": "Cat"}
			).insert()

	def test_delete_removes_records_reminders_and_links(self):
		pet = make_pet(make_pet_parent())
		record = make_record(pet, next_due_date=add_days(today(), 30))
		frappe.get_doc(
			{
				"doctype": "Pet Reminder",
				"pet": pet,
				"title": "Booster",
				"due_date": today(),
				"health_record": record,
			}
		).insert()
		frappe.get_doc({"doctype": "Pet Passport Share", "pet": pet}).insert()
		frappe.delete_doc("Pet", pet)
		for doctype in ("Pet Health Record", "Pet Reminder", "Pet Passport Share"):
			self.assertFalse(frappe.db.exists(doctype, {"pet": pet}), doctype)

	def test_pets_cannot_be_archived(self):
		self.assertFalse(frappe.get_meta("Pet").has_field("status"))

	def test_owner_deletes_pet_with_files_and_enquiries(self):
		user = make_pet_parent()
		pet = make_pet(user)
		record = make_record(pet)
		file = frappe.get_doc(
			{
				"doctype": "File",
				"file_name": "report.txt",
				"content": b"lab report",
				"is_private": 1,
				"attached_to_doctype": "Pet Health Record",
				"attached_to_name": record,
			}
		).insert()
		provider = make_provider()
		frappe.set_user(user)
		open_enquiry, done_enquiry = (
			frappe.get_doc(
				{
					"doctype": "Service Enquiry",
					"service_provider": provider,
					"pet": pet,
					"message": "Full groom please",
				}
			).insert()
			for _ in range(2)
		)
		frappe.db.set_value("Service Enquiry", done_enquiry.name, "status", "Completed")
		frappe.set_user(user)
		self.addCleanup(frappe.set_user, "Administrator")
		self.assertEqual(
			get_delete_summary(pet),
			{"records": 1, "reminders": 0, "passport_links": 0, "files": 1, "enquiries": 2},
		)
		frappe.delete_doc("Pet", pet)
		self.assertFalse(frappe.db.exists("Pet Health Record", record))
		self.assertFalse(frappe.db.exists("File", file.name))
		for name, status in ((open_enquiry.name, "Cancelled"), (done_enquiry.name, "Completed")):
			enquiry = frappe.db.get_value(
				"Service Enquiry", name, ["pet", "pet_name", "pet_parent", "status"], as_dict=True
			)
			self.assertEqual(
				enquiry,
				{
					"pet": None,
					"pet_name": "Deleted pet",
					"pet_parent": pet_parent_name(user),
					"status": status,
				},
			)

	def test_delete_summary_needs_delete_permission(self):
		pet = make_pet(make_pet_parent())
		frappe.set_user(make_pet_parent())
		self.addCleanup(frappe.set_user, "Administrator")
		with self.assertRaises(frappe.PermissionError):
			get_delete_summary(pet)
