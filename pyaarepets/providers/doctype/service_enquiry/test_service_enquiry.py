# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, now_datetime

from pyaarepets.tests.utils import make_pet, make_pet_parent, make_provider
from pyaarepets.utils.enquiry import PARENT, PROVIDER

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, pets and providers are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Pet Parent", "Pet", "Service Provider"]


class IntegrationTestServiceEnquiry(IntegrationTestCase):
	"""
	Integration tests for ServiceEnquiry.
	Use this class for testing interactions between multiple components.
	"""

	def tearDown(self):
		frappe.set_user("Administrator")

	def make(self, provider=None, pet=None, **values):
		self.parent = make_pet_parent()
		return frappe.get_doc(
			{
				"doctype": "Service Enquiry",
				"service_provider": provider or make_provider(),
				"pet": pet or make_pet(self.parent),
				"message": "Milo needs a full groom.",
				**values,
			}
		).insert()

	def test_only_approved_providers_accepting_enquiries(self):
		for provider in (make_provider(status="Submitted"), make_provider(accepting_enquiries=0)):
			with self.subTest(provider=provider), self.assertRaises(frappe.ValidationError):
				self.make(provider)

	def test_needs_message_and_active_pet(self):
		with self.assertRaises(frappe.ValidationError):
			self.make(message="hi")
		with self.assertRaises(frappe.ValidationError):
			self.make(pet=make_pet(make_pet_parent(), status="Archived"))

	def test_links_parent_and_provider_and_notifies_provider(self):
		enquiry = self.make()
		self.assertEqual(frappe.db.get_value("Pet Parent", enquiry.pet_parent, "user"), self.parent)
		self.assertEqual(
			enquiry.provider_user, frappe.db.get_value("Service Provider", enquiry.service_provider, "user")
		)
		self.assertEqual(
			frappe.db.get_value(
				"Notification Log", {"for_user": enquiry.provider_user, "document_name": enquiry.name}, "link"
			),
			"/business/enquiries",
		)

	def test_appointment_flow(self):
		enquiry = self.make()
		enquiry.apply_action("reply", PROVIDER, reply="We can hand-dry him.")
		enquiry.apply_action("propose", PROVIDER, appointment_on=add_days(now_datetime(), 5))
		enquiry.apply_action("confirm", PARENT)
		enquiry.apply_action("complete", PROVIDER)
		enquiry.reload()
		self.assertEqual((enquiry.status, enquiry.provider_reply), ("Completed", "We can hand-dry him."))

	def test_invalid_actions(self):
		enquiry = self.make()
		with self.assertRaises(frappe.ValidationError):
			enquiry.apply_action("confirm", PARENT)  # nothing proposed yet
		with self.assertRaises(frappe.ValidationError):
			enquiry.apply_action("propose", PROVIDER, appointment_on=add_days(now_datetime(), -1))
		with self.assertRaises(frappe.ValidationError):
			enquiry.apply_action("reply", PARENT)

	def test_status_cannot_be_set_directly(self):
		enquiry = self.make()
		enquiry.status = "Confirmed"
		with self.assertRaises(frappe.ValidationError):
			enquiry.save()

	def test_visibility(self):
		enquiry = self.make()
		frappe.set_user(self.parent)
		self.assertEqual(frappe.get_list("Service Enquiry", pluck="name"), [enquiry.name])
		frappe.set_user(enquiry.provider_user)
		self.assertEqual(frappe.get_list("Service Enquiry", pluck="name"), [enquiry.name])
		frappe.set_user(make_pet_parent())
		self.assertEqual(frappe.get_list("Service Enquiry", pluck="name"), [])
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Service Enquiry", enquiry.name).check_permission("read")
