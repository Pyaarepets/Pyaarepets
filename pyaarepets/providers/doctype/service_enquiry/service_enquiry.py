# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import get_datetime, now_datetime

from pyaarepets.services.emails import send_notice
from pyaarepets.services.guards import clear_system_fields, ensure_unchanged, system_update
from pyaarepets.services.notifications import notify
from pyaarepets.services.otp_email import outgoing_account_problem
from pyaarepets.utils.enquiry import FINAL_STATUSES, PARENT, PROVIDER, InvalidTransition, next_status

# Set through act() only.
SYSTEM_FIELDS = ("status", "appointment_on", "provider_reply")
MESSAGE_LENGTH = (5, 1000)
LINKS = {PARENT: "/enquiries", PROVIDER: "/business/enquiries"}
# The business's answers that are emailed to the Pet Parent.
EMAILED_ACTIONS = ("reply", "propose", "decline")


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
		pet: DF.Link | None
		pet_name: DF.Data | None
		pet_parent: DF.Link | None
		preferred_time: DF.Data | None
		provider_name: DF.Data | None
		provider_reply: DF.SmallText | None
		provider_user: DF.Link | None
		service: DF.Link | None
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
		if self.is_new():
			self.validate_new()

	def validate_new(self):
		"""A new enquiry comes from the logged-in Pet Parent about one of their own pets, and starts as Submitted."""
		clear_system_fields(self, SYSTEM_FIELDS)
		self.status = "Submitted"
		sender = frappe.db.get_value("Pet Parent", {"user": frappe.session.user}, "name")
		if not sender:
			frappe.throw(_("Only Pet Parents can send enquiries."), frappe.PermissionError)
		if not self.pet:
			frappe.throw(_("Choose which pet this enquiry is for."))
		if frappe.db.get_value("Pet", self.pet, "pet_parent") != sender:
			frappe.throw(_("Choose one of your own pets."), frappe.PermissionError)
		self.message = (self.message or "").strip()
		if not MESSAGE_LENGTH[0] <= len(self.message) <= MESSAGE_LENGTH[1]:
			frappe.throw(_("Write a message to the business (5 to 1,000 characters)."))
		provider = frappe.get_cached_doc("Service Provider", self.service_provider)
		if provider.status != "Approved":
			frappe.throw(_("This business isn't available on PyaarePets."))
		if provider.user == frappe.session.user:
			frappe.throw(_("You can't send an enquiry to your own business."))
		if not provider.accepting_enquiries:
			frappe.throw(_("This business isn't taking new enquiries right now."))
		if self.service and self.service not in {row.service for row in provider.rates}:
			frappe.throw(_("{0} doesn't offer {1}.").format(provider.business_name, self.service))

	def after_insert(self):
		subject = (
			_("New enquiry for {0}: {1}").format(self.pet_name, self.service)
			if self.service
			else _("New enquiry for {0}").format(self.pet_name)
		)
		notify(self.provider_user, subject, self, LINKS[PROVIDER])

	def act(self, action: str, *, reply: str | None = None, appointment_on: str | None = None):
		"""Apply a status action as the current user (parent or provider) and notify the other side."""
		actor = self.actor(frappe.session.user)
		try:
			self.status = next_status(action, actor, self.status)
		except InvalidTransition as e:
			frappe.throw(_(str(e)))
		if reply:
			self.provider_reply = reply.strip()[: MESSAGE_LENGTH[1]]
		if action == "propose":
			if not appointment_on or get_datetime(appointment_on) <= now_datetime():
				frappe.throw(_("Choose a future date and time for the appointment."))
			self.appointment_on = get_datetime(appointment_on)
		with system_update():
			self.save()
		other = PROVIDER if actor == PARENT else PARENT
		subject = self.update_subject(action)
		notify(self.user_of(other), subject, self, LINKS[other])
		if action in EMAILED_ACTIONS:
			self.email_parent(subject)

	def update_subject(self, action: str) -> str:
		"""What the other side is told after ``action``."""
		business, pet = self.provider_name, self.pet_name
		return {
			"reply": _("{0} replied to your enquiry for {1}").format(business, pet),
			"propose": _("{0} proposed an appointment for {1}").format(business, pet),
			"decline": _("{0} declined your enquiry for {1}").format(business, pet),
			"complete": _("{0} marked the appointment for {1} as completed").format(business, pet),
			"no_show": _("{0} marked the appointment for {1} as missed").format(business, pet),
			"confirm": _("Appointment confirmed for {0}").format(pet),
			"cancel": _("Enquiry cancelled for {0}").format(pet),
		}[action]

	def email_parent(self, subject: str):
		"""Email the Pet Parent about the business's answer when they keep "Enquiry updates" on (no message or health details)."""
		parent = frappe.db.get_value(
			"Pet Parent", self.pet_parent, ["email", "notify_enquiries"], as_dict=True
		)
		if not (parent and parent.notify_enquiries):
			return
		if problem := outgoing_account_problem():
			frappe.log_error(title="PyaarePets enquiry email not sent", message=problem)
			return
		send_notice(parent.email, subject, LINKS[PARENT], self)

	def detach_deleted_pet(self):
		"""The pet is being deleted: the provider keeps the enquiry without the pet."""
		self._detach({"pet": None, "pet_name": _("Deleted pet")})

	def detach_deleted_parent(self):
		"""The pet parent's account is being deleted: the provider keeps the enquiry without them."""
		self._detach({"pet_parent": None})

	def _detach(self, values: dict):
		"""Clear the deleted links and cancel the enquiry if it is still open, telling the provider."""
		was_open, subject = self.status not in FINAL_STATUSES, self.update_subject("cancel")
		self.db_set({**values, "status": "Cancelled" if was_open else self.status})
		if was_open:
			notify(self.provider_user, subject, self, LINKS[PROVIDER])

	def actor(self, user: str) -> str:
		if user == self.provider_user:
			return PROVIDER
		if user == self.user_of(PARENT):
			return PARENT
		frappe.throw(_("This enquiry isn't available to your account."), frappe.PermissionError)

	def user_of(self, side: str) -> str:
		if side == PROVIDER:
			return self.provider_user
		return frappe.db.get_value("Pet Parent", self.pet_parent, "user")
