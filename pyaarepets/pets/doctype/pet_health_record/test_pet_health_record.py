# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.tests.utils import make_pet, make_pet_parent, make_record

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, Pet Parents and Pets are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Pet Parent", "Pet"]


class IntegrationTestPetHealthRecord(IntegrationTestCase):
	"""
	Integration tests for PetHealthRecord.
	Use this class for testing interactions between multiple components.
	"""

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_parent_fetched_from_pet(self):
		user = make_pet_parent()
		record = frappe.get_doc("Pet Health Record", make_record(make_pet(user)))
		self.assertEqual(frappe.db.get_value("Pet Parent", record.pet_parent, "user"), user)

	def test_validation(self):
		pet = make_pet(make_pet_parent())
		for values in (
			{"record_date": add_days(today(), 1)},
			{"next_due_date": add_days(today(), -60)},
			{"record_type": "Weight"},
			{"record_type": "Weight", "weight_kg": 201},
			{"title": " "},
		):
			with self.subTest(values=values), self.assertRaises(frappe.ValidationError):
				make_record(pet, **values)

	def test_weight_only_kept_for_weight_records(self):
		pet = make_pet(make_pet_parent())
		self.assertFalse(
			frappe.db.get_value("Pet Health Record", make_record(pet, weight_kg=12), "weight_kg")
		)
		weight = make_record(pet, record_type="Weight", title="Weight", weight_kg=29.6)
		self.assertEqual(frappe.db.get_value("Pet Health Record", weight, "weight_kg"), 29.6)

	def test_other_parent_cannot_read(self):
		record = make_record(make_pet(make_pet_parent()))
		frappe.set_user(make_pet_parent())
		self.assertEqual(frappe.get_list("Pet Health Record", pluck="name"), [])
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Pet Health Record", record).check_permission("read")
