"""Chat actions. Chats and messages are read and sent through REST (/api/resource/Chat, Chat Message)."""

import frappe
from frappe import _

from pyaarepets.services.accounts import require_login


@frappe.whitelist(methods=["POST"])
def start_chat(service_provider: str) -> str:
	"""Open the logged-in Pet Parent's chat with a provider, creating it the first time."""
	pet_parent = frappe.db.get_value("Pet Parent", {"user": require_login()}, "name")
	if not pet_parent:
		frappe.throw(_("Only Pet Parents can start a chat."), frappe.PermissionError)
	existing = frappe.db.get_value("Chat", {"pet_parent": pet_parent, "service_provider": service_provider})
	if existing:
		return existing
	return frappe.get_doc({"doctype": "Chat", "service_provider": service_provider}).insert().name


@frappe.whitelist(methods=["POST"])
def report_chat(chat: str, reason: str, note: str | None = None) -> None:
	"""Report the chat: it is blocked for both participants until an admin unblocks it."""
	doc = frappe.get_doc("Chat", chat)
	doc.check_permission("read")
	doc.report(frappe.session.user, reason, note)


@frappe.whitelist(methods=["POST"])
def mark_chat_read(chat: str) -> None:
	"""Clear the logged-in participant's unread count."""
	doc = frappe.get_doc("Chat", chat)
	doc.check_permission("read")
	doc.mark_read(frappe.session.user)
