# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import re

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import validate_email_address

from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile

PINCODE = re.compile(r"^[1-9]\d{5}$")

# Set only by the system (signup / verification), never by the Pet Parent.
SYSTEM_FIELDS = ("user", "email", "email_verified", "mobile_verified", "accepted_terms_on")


class PetParent(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		accepted_terms_on: DF.Datetime | None
		address: DF.SmallText | None
		city: DF.Data | None
		email: DF.Data
		email_verified: DF.Check
		full_name: DF.Data
		mobile_no: DF.Data
		mobile_verified: DF.Check
		naming_series: DF.Literal["PP-.YYYY.-"]
		pincode: DF.Data | None
		preferred_language: DF.Link | None
		profile_image: DF.AttachImage | None
		user: DF.Link
	# end: auto-generated types

	def validate(self):
		self.validate_full_name()
		self.validate_email()
		self.validate_mobile_no()
		self.validate_address()
		self.validate_system_fields()

	def validate_full_name(self):
		self.full_name = " ".join((self.full_name or "").split())
		if not 2 <= len(self.full_name) <= 80:
			frappe.throw(_("Full name must be between 2 and 80 characters."), title=_("Invalid Name"))

	def validate_email(self):
		self.email = (self.email or "").strip().lower()
		if not validate_email_address(self.email):
			frappe.throw(_("Enter a valid email address."), title=_("Invalid Email"))

	def validate_mobile_no(self):
		try:
			self.mobile_no = normalize_indian_mobile(self.mobile_no)
		except InvalidMobileNumber as e:
			frappe.throw(_(str(e)), title=_("Invalid Mobile Number"))

		if frappe.db.exists(self.doctype, {"mobile_no": self.mobile_no, "name": ("!=", self.name)}):
			frappe.throw(
				_("This mobile number is already used by another account."), frappe.UniqueValidationError
			)

		# A changed number is no longer verified.
		if not self.is_new() and self.has_value_changed("mobile_no"):
			self.mobile_verified = 0

	def validate_address(self):
		self.pincode = (self.pincode or "").strip() or None
		if self.pincode and not PINCODE.match(self.pincode):
			frappe.throw(_("Enter a valid 6-digit pincode."), title=_("Invalid Pincode"))
		for field in ("city", "address"):
			self.set(field, (self.get(field) or "").strip() or None)
		if self.address and len(self.address) > 500:
			frappe.throw(_("Address must be 500 characters or fewer."))

	def validate_system_fields(self):
		if self.is_new() or frappe.flags.pyaarepets_system_update:
			return
		for field in SYSTEM_FIELDS:
			if field == "mobile_verified" and self.has_value_changed("mobile_no"):
				continue  # reset above
			if self.has_value_changed(field):
				frappe.throw(_("{0} cannot be changed.").format(_(self.meta.get_label(field))))

	def on_update(self):
		if self.has_value_changed("full_name"):
			first_name, _sep, last_name = self.full_name.partition(" ")
			frappe.db.set_value(
				"User",
				self.user,
				{"first_name": first_name, "last_name": last_name or None, "full_name": self.full_name},
			)
