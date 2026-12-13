"""Chat over REST: participants only, both sides see their chats, unread counts, account deletion."""

import frappe
from frappe.client import insert as rest_insert
from frappe.client import set_value as rest_set_value
from frappe.tests import IntegrationTestCase

from pyaarepets.api.chat import mark_chat_read, start_chat
from pyaarepets.tests.utils import make_pet_parent, make_provider


class TestChat(IntegrationTestCase):
	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)
		self.chat = start_chat(self.provider)

	def tearDown(self):
		frappe.set_user("Administrator")

	def send(self, text):
		return rest_insert({"doctype": "Chat Message", "chat": self.chat, "text": text})

	def test_both_sides_chat_and_the_business_sees_all_its_chats(self):
		self.send("Hi, can I book a bath?")
		other_parent = make_pet_parent("Ravi Shah", login=True)
		start_chat(self.provider)
		frappe.set_user(self.provider_user)
		chats = frappe.get_list("Chat", fields=["parent_name", "provider_unread"], order_by="parent_name asc")
		self.assertEqual(
			[(c.parent_name, c.provider_unread) for c in chats], [("Asha Patel", 1), ("Ravi Shah", 0)]
		)
		self.send("Sure, 5 pm?")
		frappe.set_user(self.parent)
		texts = frappe.get_list(
			"Chat Message", filters={"chat": self.chat}, pluck="text", order_by="creation asc"
		)
		self.assertEqual(texts, ["Hi, can I book a bath?", "Sure, 5 pm?"])
		frappe.set_user(other_parent)
		self.assertEqual(frappe.get_list("Chat Message", pluck="name"), [])

	def test_mark_read_clears_only_my_count(self):
		self.send("Hello")
		frappe.set_user(self.provider_user)
		self.send("Hi!")
		mark_chat_read(self.chat)
		self.assertEqual(frappe.db.get_value("Chat", self.chat, ["provider_unread", "parent_unread"]), (0, 1))

	def test_outsiders_cannot_read_or_post(self):
		self.send("Private")
		frappe.set_user(make_pet_parent())
		self.assertEqual(frappe.get_list("Chat", pluck="name"), [])
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Chat", self.chat).check_permission("read")
		with self.assertRaises(frappe.PermissionError):
			self.send("Let me in")
		with self.assertRaises(frappe.PermissionError):
			mark_chat_read(self.chat)

	def test_messages_and_chat_summary_cannot_be_edited(self):
		message = self.send("Original")
		with self.assertRaises(frappe.PermissionError):
			rest_set_value("Chat Message", message["name"], "text", "Changed")
		with self.assertRaises(frappe.PermissionError):
			rest_set_value("Chat", self.chat, "provider_unread", 0)

	def test_deleting_the_user_deletes_their_chats(self):
		message = self.send("Hello")
		frappe.set_user("Administrator")
		frappe.delete_doc("User", self.parent)
		self.assertFalse(frappe.db.exists("Chat", self.chat))
		self.assertFalse(frappe.db.exists("Chat Message", message["name"]))
