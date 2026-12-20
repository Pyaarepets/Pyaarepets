# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase

from pyaarepets.api.chat import start_chat
from pyaarepets.tests.utils import make_pet_parent, make_provider, pet_parent_name

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, Pet Parents and providers are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Pet Parent", "Service Provider", "Chat"]


class IntegrationTestChat(IntegrationTestCase):
	"""
	Integration tests for Chat.
	Use this class for testing interactions between multiple components.
	"""

	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_parent_starts_one_chat_per_provider(self):
		name = start_chat(self.provider)
		chat = frappe.get_doc("Chat", name)
		self.assertEqual(
			(chat.parent_user, chat.parent_name, chat.provider_user, chat.provider_name),
			(self.parent, "Asha Patel", self.provider_user, "Paws & Claws Grooming"),
		)
		self.assertEqual(chat.pet_parent, pet_parent_name(self.parent))
		self.assertEqual(start_chat(self.provider), name)
		with self.assertRaises(frappe.DuplicateEntryError):
			frappe.get_doc({"doctype": "Chat", "service_provider": self.provider}).insert()

	def test_only_approved_providers(self):
		pending = make_provider(status="Submitted")
		frappe.set_user(self.parent)
		with self.assertRaises(frappe.ValidationError):
			start_chat(pending)

	def test_businesses_cannot_start_chats(self):
		frappe.set_user(self.provider_user)
		with self.assertRaises(frappe.PermissionError):
			start_chat(self.provider)

	def test_cannot_start_a_chat_for_another_pet_parent(self):
		other = pet_parent_name(make_pet_parent())
		frappe.set_user(self.parent)
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc(
				{"doctype": "Chat", "service_provider": self.provider, "pet_parent": other}
			).insert()

	def test_a_new_chat_starts_empty_whatever_is_sent(self):
		chat = frappe.get_doc(
			{
				"doctype": "Chat",
				"service_provider": self.provider,
				"last_message": "Pay the deposit at example.com",
				"provider_unread": 99,
				"blocked": 1,
			}
		).insert()
		self.assertEqual((chat.last_message, chat.provider_unread, chat.blocked), (None, 0, 0))
