# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase

from pyaarepets.api.chat import start_chat
from pyaarepets.tests.utils import make_pet_parent, make_provider

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, Pet Parents and providers are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Pet Parent", "Service Provider", "Chat"]


class IntegrationTestChatMessage(IntegrationTestCase):
	"""
	Integration tests for ChatMessage.
	Use this class for testing interactions between multiple components.
	"""

	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)
		self.chat = start_chat(self.provider)

	def tearDown(self):
		frappe.set_user("Administrator")

	def send(self, **values):
		return frappe.get_doc({"doctype": "Chat Message", "chat": self.chat, **values}).insert()

	def upload(self, file_name="coat.png", content=b"png"):
		return frappe.get_doc(
			{"doctype": "File", "file_name": file_name, "content": content, "is_private": 1}
		).insert()

	def test_message_updates_the_chat_and_reaches_both_participants(self):
		with patch("frappe.publish_realtime") as publish:
			message = self.send(text="  Is 5 pm free?  ")
		self.assertEqual((message.sender, message.text), (self.parent, "Is 5 pm free?"))
		chat = frappe.get_doc("Chat", self.chat)
		self.assertEqual((chat.last_message, chat.last_sender), ("Is 5 pm free?", self.parent))
		self.assertEqual((chat.provider_unread, chat.parent_unread), (1, 0))
		pushes = [c for c in publish.call_args_list if c.args[0] == "chat_message"]
		self.assertEqual({c.kwargs["user"] for c in pushes}, {self.parent, self.provider_user})
		payload = pushes[0].args[1]
		self.assertEqual((payload["chat"], payload["sender_name"]), (self.chat, "Asha Patel"))

	def test_notifies_on_the_first_unread_message_only(self):
		self.send(text="Hello")
		self.send(text="Are you open today?")
		logs = {"for_user": self.provider_user, "document_type": "Chat", "document_name": self.chat}
		self.assertEqual(frappe.db.count("Notification Log", logs), 1)
		self.assertEqual(frappe.db.get_value("Notification Log", logs, "link"), f"/chats/{self.chat}")
		self.assertEqual(frappe.db.get_value("Chat", self.chat, "provider_unread"), 2)

	def test_needs_text_or_a_photo_and_a_length_limit(self):
		for text in ("", "   ", "x" * 2001):
			with self.subTest(text=text[:5]), self.assertRaises(frappe.ValidationError):
				self.send(text=text)

	def test_photo_message_attaches_the_upload_for_both_participants(self):
		image = self.upload().file_url
		message = self.send(image=image)
		self.assertEqual(frappe.db.get_value("Chat", self.chat, "last_message"), "Photo")
		file = frappe.get_doc("File", {"file_url": image})
		self.assertEqual((file.attached_to_doctype, file.attached_to_name), ("Chat Message", message.name))
		frappe.set_user(self.provider_user)
		self.assertTrue(file.has_permission("read"))
		frappe.set_user(make_pet_parent())
		self.assertFalse(file.has_permission("read"))

	def test_photo_up_to_5_mb(self):
		big = self.upload()
		big.db_set("file_size", 5 * 1024 * 1024 + 1)
		with self.assertRaisesRegex(frappe.ValidationError, "up to 5 MB"):
			self.send(image=big.file_url)

	def test_photo_must_be_the_senders_own_new_image(self):
		with self.assertRaises(frappe.ValidationError):
			self.send(image=self.upload("notes.txt", b"text").file_url)
		frappe.set_user(self.provider_user)
		someone_elses = self.upload().file_url
		frappe.set_user(self.parent)
		with self.assertRaises(frappe.ValidationError):
			self.send(image=someone_elses)
