# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_to_date, now_datetime

from pyaarepets.tests.utils import make_pet, make_pet_parent
from pyaarepets.utils.passport import hash_token

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, Pet Parents and Pets are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Pet Parent", "Pet"]


class IntegrationTestPetPassportShare(IntegrationTestCase):
	"""
	Integration tests for PetPassportShare.
	Use this class for testing interactions between multiple components.
	"""

	def make(self, pet, **values):
		return frappe.get_doc({"doctype": "Pet Passport Share", "pet": pet, **values}).insert()

	def test_token_is_random_and_stored_hashed(self):
		share = self.make(make_pet(make_pet_parent()))
		token = share.get_link_token()
		self.assertGreaterEqual(len(token), 40)
		self.assertEqual(share.token_hash, hash_token(token))
		self.assertNotEqual(frappe.db.get_value("Pet Passport Share", share.name, "token"), token)

	def test_new_link_replaces_old(self):
		pet = make_pet(make_pet_parent())
		first, second = self.make(pet), self.make(pet)
		first.reload()
		self.assertEqual((first.status, second.status), ("Revoked", "Active"))
		self.assertTrue(first.revoked_on)

	def test_expiry(self):
		share = self.make(make_pet(make_pet_parent()), expires_on=add_to_date(now_datetime(), hours=1))
		self.assertTrue(share.is_live)
		share.db_set("expires_on", add_to_date(now_datetime(), hours=-1))
		self.assertFalse(share.is_live)
		with self.assertRaises(frappe.ValidationError):
			self.make(make_pet(make_pet_parent()), expires_on=add_to_date(now_datetime(), hours=-1))

	def test_system_fields_and_choices_cannot_change(self):
		share = self.make(make_pet(make_pet_parent()))
		for field, value in (("status", "Revoked"), ("view_count", 9), ("share_phone", 1)):
			with self.subTest(field=field), self.assertRaises(frappe.ValidationError):
				share.reload()
				share.set(field, value)
				share.save()

	def test_a_new_link_starts_unviewed_whatever_is_sent(self):
		share = self.make(make_pet(make_pet_parent()), view_count=500, revoked_on="2020-01-01")
		self.assertEqual((share.status, share.view_count, share.revoked_on), ("Active", 0, None))
