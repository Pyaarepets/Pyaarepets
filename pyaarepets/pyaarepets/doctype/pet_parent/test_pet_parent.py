# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase

from pyaarepets.services import accounts
from pyaarepets.tests.utils import PASSWORD, random_email, random_mobile

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users are created by the tests and Languages are standard records; skip auto-generating
# their (ERPNext-wide) link graph, which includes DocTypes from apps not installed.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Language"]


class IntegrationTestPetParent(IntegrationTestCase):
	"""
	Integration tests for PetParent.
	Use this class for testing interactions between multiple components.
	"""

	def make(self, **kw):
		frappe.set_user("Administrator")
		user = accounts.create_account(
			kw.get("email") or random_email(),
			kw.get("full_name", "Asha Patel"),
			accounts.ROLE_PET_PARENT,
			PASSWORD,
		)
		doc = frappe.get_doc("Pet Parent", {"user": user})
		if mobile := kw.get("mobile", random_mobile()):
			doc.mobile_no = mobile
			doc.save()
		return doc

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_mobile_is_optional(self):
		self.assertIsNone(self.make(mobile=None).mobile_no)

	def test_desk_connections_show_pets_and_enquiries(self):
		links = {(l.link_doctype, l.link_fieldname) for l in frappe.get_meta("Pet Parent").links}
		self.assertEqual(links, {("Pet", "pet_parent"), ("Service Enquiry", "pet_parent")})

	def test_naming_series(self):
		doc = self.make()
		self.assertEqual(doc.naming_series, "PP-.YYYY.-")
		self.assertRegex(doc.name, r"^PP-\d{4}-\d{5}$")

	def test_defaults_and_verification_flags(self):
		doc = self.make()
		self.assertEqual(doc.city, "Surat")
		self.assertEqual(doc.preferred_language, "en")
		self.assertEqual(doc.email_verified, 1)
		self.assertEqual(doc.mobile_verified, 0)
		self.assertEqual(doc.state, "Gujarat")

	def test_normalisation(self):
		doc = self.make(
			full_name="  Ravi   Shah ", email=" Ravi.Shah.%s@Example.com " % frappe.generate_hash(length=4)
		)
		self.assertEqual(doc.full_name, "Ravi Shah")
		self.assertEqual(doc.email, doc.email.lower().strip())
		self.assertTrue(doc.mobile_no.startswith("+91"))

	def test_field_validation(self):
		doc = self.make()
		for field, value in [
			("full_name", "A"),
			("pincode", "012345"),
			("mobile_no", "12345"),
			("preferred_language", "xx-not-a-language"),
			("address", "x" * 501),
		]:
			with self.subTest(field=field):
				doc.reload()
				doc.set(field, value)
				with self.assertRaises(frappe.ValidationError):
					doc.save()

	def test_mobile_unique(self):
		a = self.make()
		b = self.make()
		b.mobile_no = a.mobile_no
		with self.assertRaises(frappe.ValidationError):
			b.save()

	def test_system_fields_immutable(self):
		doc = self.make()
		for field, value in [
			("email", random_email()),
			("email_verified", 0),
			("mobile_verified", 1),
			("user", "Administrator"),
		]:
			with self.subTest(field=field):
				doc.reload()
				doc.set(field, value)
				with self.assertRaises(frappe.ValidationError):
					doc.save()

	def test_changing_mobile_resets_verification(self):
		doc = self.make()
		frappe.flags.pyaarepets_system_update = True
		try:
			doc.db_set("mobile_verified", 1)
		finally:
			frappe.flags.pyaarepets_system_update = False
		doc.reload()
		doc.mobile_no = random_mobile()
		doc.save()
		self.assertEqual(doc.mobile_verified, 0)

	def test_full_name_synced_to_user(self):
		doc = self.make()
		doc.full_name = "Asha R Patel"
		doc.save()
		self.assertEqual(
			frappe.db.get_value("User", doc.user, ["first_name", "last_name"]), ("Asha", "R Patel")
		)
