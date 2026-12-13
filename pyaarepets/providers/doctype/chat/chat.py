# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document

from pyaarepets.services.notifications import notify

PARENT, PROVIDER = "parent", "provider"
PREVIEW_LENGTH = 140


class Chat(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		last_message: DF.Data | None
		last_message_on: DF.Datetime | None
		last_sender: DF.Link | None
		naming_series: DF.Literal["CHAT-.YYYY.-"]
		parent_name: DF.Data | None
		parent_unread: DF.Int
		parent_user: DF.Link | None
		pet_parent: DF.Link | None
		provider_name: DF.Data | None
		provider_unread: DF.Int
		provider_user: DF.Link | None
		service_provider: DF.Link
	# end: auto-generated types

	def before_insert(self):
		"""The logged-in Pet Parent starts a chat with an approved provider, once per provider."""
		self.pet_parent = self.pet_parent or frappe.db.get_value(
			"Pet Parent", {"user": frappe.session.user}, "name"
		)
		if not self.pet_parent:
			frappe.throw(_("Only Pet Parents can start a chat."), frappe.PermissionError)
		provider = frappe.get_cached_doc("Service Provider", self.service_provider)
		if provider.status != "Approved":
			frappe.throw(_("This provider isn't available on PyaarePets."))
		self.parent_user, self.parent_name = frappe.db.get_value(
			"Pet Parent", self.pet_parent, ["user", "full_name"]
		)
		self.provider_user, self.provider_name = provider.user, provider.business_name
		if self.parent_user == self.provider_user:
			frappe.throw(_("You can't message your own business."))
		if frappe.db.exists(
			"Chat", {"pet_parent": self.pet_parent, "service_provider": self.service_provider}
		):
			frappe.throw(
				_("You already have a chat with {0}. Open it from Chats.").format(self.provider_name),
				frappe.DuplicateEntryError,
			)

	def on_trash(self):
		for message in frappe.get_all("Chat Message", filters={"chat": self.name}, pluck="name"):
			frappe.delete_doc("Chat Message", message)

	def side_of(self, user: str) -> str:
		if user == self.parent_user:
			return PARENT
		if user == self.provider_user:
			return PROVIDER
		frappe.throw(_("Not your chat."), frappe.PermissionError)

	def name_of(self, side: str) -> str:
		return self.parent_name if side == PARENT else self.provider_name

	def user_of(self, side: str) -> str:
		return self.parent_user if side == PARENT else self.provider_user

	def record_message(self, message) -> None:
		"""Update the list preview and the receiver's unread count; notify them on their first unread message."""
		other = PROVIDER if self.side_of(message.sender) == PARENT else PARENT
		unread = self.get(f"{other}_unread") or 0
		self.db_set(
			{
				"last_message": (message.text or _("Photo"))[:PREVIEW_LENGTH],
				"last_sender": message.sender,
				"last_message_on": message.creation,
				f"{other}_unread": unread + 1,
			}
		)
		if not unread:
			sender = self.name_of(PROVIDER if other == PARENT else PARENT)
			notify(self.user_of(other), _("New message from {0}").format(sender), self, f"/chats/{self.name}")

	def mark_read(self, user: str) -> None:
		field = f"{self.side_of(user)}_unread"
		if self.get(field):
			self.db_set(field, 0, update_modified=False)
