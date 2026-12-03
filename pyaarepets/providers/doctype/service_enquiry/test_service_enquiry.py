# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, now_datetime

from pyaarepets.tests.utils import make_master, make_pet, make_pet_parent, make_provider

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

	def act(self, enquiry, user, action, **kw):
		frappe.set_user(user)
		enquiry.reload()
		enquiry.act(action, **kw)

	def test_appointment_flow(self):
		enquiry = self.make(service="Full groom")
		provider = enquiry.provider_user
		self.act(enquiry, provider, "reply", reply="We can hand-dry him.")
		self.act(enquiry, provider, "propose", appointment_on=str(add_days(now_datetime(), 5)))
		self.act(enquiry, self.parent, "confirm")
		self.act(enquiry, provider, "complete")
		enquiry.reload()
		self.assertEqual((enquiry.status, enquiry.provider_reply), ("Completed", "We can hand-dry him."))

	def test_invalid_actions(self):
		enquiry = self.make()
		with self.assertRaises(frappe.ValidationError):
			self.act(enquiry, self.parent, "confirm")  # nothing proposed yet
		with self.assertRaises(frappe.ValidationError):
			self.act(
				enquiry, enquiry.provider_user, "propose", appointment_on=str(add_days(now_datetime(), -1))
			)
		with self.assertRaises(frappe.ValidationError):
			self.act(enquiry, self.parent, "reply")
		with self.assertRaises(frappe.PermissionError):
			self.act(enquiry, make_pet_parent(), "cancel")

	def test_service_must_be_offered(self):
		frappe.set_user("Administrator")
		make_master("Service", "Boarding night", category="Boarding & day-care")
		with self.assertRaises(frappe.ValidationError):
			self.make(service="Boarding night")

	def test_internal_note_hidden_from_parent(self):
		enquiry = self.make()
		frappe.set_user(enquiry.provider_user)
		enquiry.reload()
		enquiry.internal_note = "Prefers towel dry"
		enquiry.save()
		frappe.set_user(self.parent)
		[row] = frappe.get_list("Service Enquiry", fields=["name", "internal_note"])
		self.assertIsNone(row.get("internal_note"))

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
