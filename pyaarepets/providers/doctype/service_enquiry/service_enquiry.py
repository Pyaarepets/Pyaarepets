# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import get_datetime, now_datetime

from pyaarepets.services.guards import ensure_unchanged, system_update
from pyaarepets.services.notifications import notify
from pyaarepets.utils.enquiry import PARENT, PROVIDER, InvalidTransition, next_status
from pyaarepets.utils.validation import clean_text

SYSTEM_FIELDS = ("status", "appointment_on", "provider_reply")
MESSAGE_LENGTH = (5, 1000)
PARENT_LINK, PROVIDER_LINK = "/enquiries", "/business/enquiries"


class ServiceEnquiry(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		appointment_on: DF.Datetime | None
		internal_note: DF.SmallText | None
		message: DF.SmallText
		naming_series: DF.Literal["ENQ-.YYYY.-"]
		pet: DF.Link
		pet_parent: DF.Link | None
		preferred_time: DF.Data | None
		provider_reply: DF.SmallText | None
		provider_user: DF.Link | None
		service_name: DF.Data | None
		service_provider: DF.Link
		share_age: DF.Check
		share_allergies: DF.Check
		share_phone: DF.Check
		share_vaccinations: DF.Check
		status: DF.Literal[
			"Submitted",
			"Responded",
			"Appointment Proposed",
			"Confirmed",
			"Completed",
			"No Show",
			"Cancelled",
			"Declined",
		]
	# end: auto-generated types

	def validate(self):
		ensure_unchanged(self, SYSTEM_FIELDS)
		if not self.is_new():
			return
		self.message = (self.message or "").strip()
		if not MESSAGE_LENGTH[0] <= len(self.message) <= MESSAGE_LENGTH[1]:
			frappe.throw(_("Write a short message to the provider (5 to 1000 characters)."))
		self.service_name = clean_text(self.service_name) or None
		provider = frappe.db.get_value(
			"Service Provider", self.service_provider, ["status", "accepting_enquiries"], as_dict=True
		)
		if not provider or provider.status != "Approved":
			frappe.throw(_("This provider isn't available on PyaarePets."))
		if not provider.accepting_enquiries:
			frappe.throw(_("This provider isn't taking new enquiries right now."))
		if frappe.db.get_value("Pet", self.pet, "status") != "Active":
			frappe.throw(_("Choose an active pet for this enquiry."))

	def after_insert(self):
		notify(
			self.provider_user,
			_("New enquiry for {0}").format(self.service_name or _("your services")),
			self,
			PROVIDER_LINK,
		)

	def apply_action(self, action: str, actor: str, *, reply: str | None = None, appointment_on=None):
		"""Move the enquiry through its status rules (utils.enquiry) and tell the other side."""
		try:
			self.status = next_status(action, actor, self.status)
		except InvalidTransition as e:
			frappe.throw(_(str(e)))
		if reply is not None:
			self.provider_reply = (reply or "").strip()[: MESSAGE_LENGTH[1]] or self.provider_reply
		if action == "propose":
			if not appointment_on or get_datetime(appointment_on) <= now_datetime():
				frappe.throw(_("Choose a future date and time for the appointment."))
			self.appointment_on = get_datetime(appointment_on)
		with system_update():
			self.save(ignore_permissions=True)  # callers check who may act on this enquiry
		if actor == PARENT:
			recipient, link = self.provider_user, PROVIDER_LINK
		else:
			recipient, link = frappe.db.get_value("Pet Parent", self.pet_parent, "user"), PARENT_LINK
		notify(recipient, _("Enquiry update: {0}").format(_(self.status)), self, link)
