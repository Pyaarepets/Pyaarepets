# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document

from pyaarepets.services import accounts
from pyaarepets.services.guards import ensure_unchanged

# Set by sign-up and verification only.
SYSTEM_FIELDS = ("user", "email", "email_verified", "mobile_verified")


class PetParent(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		address: DF.SmallText | None
		city: DF.Data | None
		email: DF.Data
		email_verified: DF.Check
		full_name: DF.Data
		mobile_no: DF.Data | None
		mobile_verified: DF.Check
		naming_series: DF.Literal["PP-.YYYY.-"]
		notify_enquiries: DF.Check
		notify_reminders: DF.Check
		pincode: DF.Data | None
		preferred_language: DF.Link | None
		profile_image: DF.AttachImage | None
		state: DF.Literal[
			"Andaman and Nicobar Islands",
			"Andhra Pradesh",
			"Arunachal Pradesh",
			"Assam",
			"Bihar",
			"Chandigarh",
			"Chhattisgarh",
			"Dadra and Nagar Haveli and Daman and Diu",
			"Delhi",
			"Goa",
			"Gujarat",
			"Haryana",
			"Himachal Pradesh",
			"Jammu and Kashmir",
			"Jharkhand",
			"Karnataka",
			"Kerala",
			"Ladakh",
			"Lakshadweep Islands",
			"Madhya Pradesh",
			"Maharashtra",
			"Manipur",
			"Meghalaya",
			"Mizoram",
			"Nagaland",
			"Odisha",
			"Puducherry",
			"Punjab",
			"Rajasthan",
			"Sikkim",
			"Tamil Nadu",
			"Telangana",
			"Tripura",
			"Uttar Pradesh",
			"Uttarakhand",
			"West Bengal",
		]
		user: DF.Link
	# end: auto-generated types

	def before_insert(self):
		self.user = self.user or frappe.session.user

	def validate(self):
		self.full_name = accounts.clean_full_name(self.full_name)
		self.email = accounts.clean_email(self.email)
		self.update(accounts.clean_contact(self.as_dict(), self.user))
		mobile_changed = self.has_value_changed("mobile_no")
		if mobile_changed and not self.is_new():
			self.mobile_verified = 0
		skip = {"mobile_verified"} if mobile_changed else set()
		ensure_unchanged(self, [f for f in SYSTEM_FIELDS if f not in skip])

	def on_trash(self):
		"""Deleting the profile deletes the parent's pets, records and chats; providers keep enquiries without them."""
		for chat in frappe.get_all("Chat", filters={"pet_parent": self.name}, pluck="name"):
			frappe.delete_doc("Chat", chat)
		for pet in frappe.get_all("Pet", filters={"pet_parent": self.name}, pluck="name"):
			frappe.delete_doc("Pet", pet)
		for name in frappe.get_all("Service Enquiry", filters={"pet_parent": self.name}, pluck="name"):
			frappe.get_doc("Service Enquiry", name).detach_deleted_parent()

	def on_update(self):
		if self.has_value_changed("full_name") or self.has_value_changed("mobile_no"):
			first_name, _sep, last_name = self.full_name.partition(" ")
			frappe.db.set_value(
				"User",
				self.user,
				{
					"first_name": first_name,
					"last_name": last_name or None,
					"full_name": self.full_name,
					"mobile_no": self.mobile_no,
				},
			)
