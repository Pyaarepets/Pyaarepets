# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import escape_html, now, now_datetime

from pyaarepets.services import push
from pyaarepets.services.guards import clear_system_fields
from pyaarepets.services.notifications import notify, notify_admins

PARENT, PROVIDER = "parent", "provider"
PREVIEW_LENGTH = 140
REPORT_REASONS = ("Spam", "Abusive or rude", "Fraud or scam", "Other")
NOTE_LENGTH = 1000
# Filled by messages, reads and reports only.
SYSTEM_FIELDS = (
	"last_message",
	"last_sender",
	"last_message_on",
	"parent_unread",
	"provider_unread",
	"parent_last_read_on",
	"provider_last_read_on",
	"blocked",
	"blocked_by",
	"reported_on",
	"report_reason",
	"report_note",
)


class Chat(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		blocked: DF.Check
		blocked_by: DF.Link | None
		last_message: DF.Data | None
		last_message_on: DF.Datetime | None
		last_sender: DF.Link | None
		naming_series: DF.Literal["CHAT-.YYYY.-"]
		parent_last_read_on: DF.Datetime | None
		parent_name: DF.Data | None
		parent_unread: DF.Int
		parent_user: DF.Link | None
		pet_parent: DF.Link | None
		provider_last_read_on: DF.Datetime | None
		provider_name: DF.Data | None
		provider_unread: DF.Int
		provider_user: DF.Link | None
		report_note: DF.SmallText | None
		report_reason: DF.Literal["", "Spam", "Abusive or rude", "Fraud or scam", "Other"]
		reported_on: DF.Datetime | None
		service_provider: DF.Link
	# end: auto-generated types

	def before_insert(self):
		"""The logged-in Pet Parent starts an empty chat with an approved provider, once per provider."""
		clear_system_fields(self, SYSTEM_FIELDS)
		self.pet_parent = self.pet_parent or frappe.db.get_value(
			"Pet Parent", {"user": frappe.session.user}, "name"
		)
		if not self.pet_parent:
			frappe.throw(_("Only Pet Parents can start a chat."), frappe.PermissionError)
		provider = frappe.get_cached_doc("Service Provider", self.service_provider)
		if provider.status != "Approved":
			frappe.throw(_("This business isn't available on PyaarePets."))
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
				_("You already have a chat with {0}. Open it from your Inbox.").format(self.provider_name),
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
		frappe.throw(_("This chat isn't available to your account."), frappe.PermissionError)

	def name_of(self, side: str) -> str:
		return self.parent_name if side == PARENT else self.provider_name

	def user_of(self, side: str) -> str:
		return self.parent_user if side == PARENT else self.provider_user

	def record_message(self, message) -> None:
		"""Update the list preview and the receiver's unread count; alert their phones, and the bell on their first unread message."""
		other = PROVIDER if self.side_of(message.sender) == PARENT else PARENT
		unread = self.get(f"{other}_unread") or 0
		preview = (message.text or _("Photo"))[:PREVIEW_LENGTH]
		self.db_set(
			{
				"last_message": preview,
				"last_sender": message.sender,
				"last_message_on": message.creation,
				f"{other}_unread": unread + 1,
			}
		)
		sender = self.name_of(PROVIDER if other == PARENT else PARENT)
		subject, link = _("New message from {0}").format(sender), f"/chats/{self.name}"
		if not unread:
			notify(self.user_of(other), subject, self, link)
		push.push(self.user_of(other), subject, preview, link, self.name)

	def report(self, user: str, reason: str, note: str | None) -> None:
		"""Block the chat for both sides at once (only an admin can unblock it) and alert the admins."""
		self.side_of(user)
		if self.blocked:
			frappe.throw(_("This chat is already blocked."))
		if reason not in REPORT_REASONS:
			frappe.throw(_("Choose a reason."))
		note = (note or "").strip()
		if len(note) > NOTE_LENGTH:
			frappe.throw(_("The note can be up to {0} characters.").format(NOTE_LENGTH))
		self.db_set(
			{
				"blocked": 1,
				"blocked_by": user,
				"reported_on": now_datetime(),
				"report_reason": reason,
				"report_note": escape_html(note) or None,
			}
		)
		notify_admins(_("Chat reported and blocked: {0}").format(_(reason)), self)

	def mark_read(self, user: str) -> None:
		"""Clear my unread count and tell the other side when I read their messages (the blue ticks)."""
		side = self.side_of(user)
		if not self.get(f"{side}_unread"):
			return
		read_on = now()
		self.db_set({f"{side}_unread": 0, f"{side}_last_read_on": read_on}, update_modified=False)
		other = self.user_of(PROVIDER if side == PARENT else PARENT)
		frappe.publish_realtime(
			"chat_read",
			{"chat": self.name, "reader": user, "read_on": read_on},
			user=other,
			after_commit=True,
		)
