# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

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
		self.assertEqual((pet.status, pet.sex), ("Active", "Unknown"))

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

	def test_delete_blocked_by_enquiries(self):
		pet = make_pet(make_pet_parent())
		frappe.get_doc(
			{
				"doctype": "Service Enquiry",
				"service_provider": make_provider(),
				"pet": pet,
				"message": "Full groom please",
			}
		).insert()
		with self.assertRaises(frappe.LinkExistsError):
			frappe.delete_doc("Pet", pet)
