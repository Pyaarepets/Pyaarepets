# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document

TEXT_LENGTH = 2000
MAX_PHOTO_MB = 5
IMAGE_EXTENSIONS = ("jpg", "jpeg", "png", "gif")


class ChatMessage(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		chat: DF.Link
		image: DF.AttachImage | None
		sender: DF.Link | None
		text: DF.SmallText | None
	# end: auto-generated types

	def before_insert(self):
		"""The sender is the logged-in participant; a message has text, a photo or both."""
		self.sender = frappe.session.user
		if frappe.db.get_value("Chat", self.chat, "blocked"):
			frappe.throw(_("This chat is no longer available."), frappe.PermissionError)
		self.text = (self.text or "").strip() or None
		if not self.text and not self.image:
			frappe.throw(_("Write a message or add a photo."))
		if self.text and len(self.text) > TEXT_LENGTH:
			frappe.throw(_("A message can be up to {0} characters.").format(TEXT_LENGTH))
		if self.image:
			self.validate_image()

	def validate_image(self):
		"""Only a JPG, PNG or GIF up to 5 MB that the sender just uploaded (Frappe then attaches it to this message)."""
		if self.image.rsplit(".", 1)[-1].lower() not in IMAGE_EXTENSIONS:
			frappe.throw(_("Add a JPG, PNG or GIF photo."), title=_("Not a photo"))
		size = frappe.db.get_value(
			"File",
			{"file_url": self.image, "owner": self.sender, "attached_to_doctype": ("is", "not set")},
			"file_size",
		)
		if size is None:
			frappe.throw(_("The photo didn't finish uploading. Please add it again."))
		if size > MAX_PHOTO_MB * 1024 * 1024:
			frappe.throw(_("Photos can be up to {0} MB.").format(MAX_PHOTO_MB))

	def after_insert(self):
		"""Update the chat and push the message to both participants' open apps."""
		chat = frappe.get_doc("Chat", self.chat, for_update=True)
		chat.record_message(self)
		payload = {
			"name": self.name,
			"chat": self.chat,
			"sender": self.sender,
			"sender_name": chat.name_of(chat.side_of(self.sender)),
			"text": self.text,
			"image": self.image,
			"creation": str(self.creation),
		}
		for user in {chat.parent_user, chat.provider_user}:
			frappe.publish_realtime("chat_message", payload, user=user, after_commit=True)


def on_doctype_update():
	"""A chat's messages are read newest first."""
	frappe.db.add_index("Chat Message", ["chat", "creation"])
