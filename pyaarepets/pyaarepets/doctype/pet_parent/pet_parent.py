# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import now_datetime, validate_email_address

from pyaarepets.services.guards import ensure_unchanged
from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile
from pyaarepets.utils.validation import is_valid_pincode

# Set only by the system (signup / verification), never by the Pet Parent.
SYSTEM_FIELDS = (
	"user",
	"email",
	"email_verified",
	"mobile_verified",
	"accepted_terms_on",
	"privacy_accepted_on",
	"marketing_consent_on",
)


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
		marketing_consent: DF.Check
		marketing_consent_on: DF.Datetime | None
		mobile_no: DF.Data
		mobile_verified: DF.Check
		naming_series: DF.Literal["PP-.YYYY.-"]
		notify_enquiries: DF.Check
		notify_reminders: DF.Check
		pincode: DF.Data | None
		preferred_language: DF.Link | None
		privacy_accepted_on: DF.Datetime | None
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
			"Lakshadweep",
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

	def validate(self):
		self.validate_full_name()
		self.validate_email()
		self.validate_mobile_no()
		self.validate_address()
		self.validate_system_fields()
		self.stamp_marketing_consent()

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
		if self.pincode and not is_valid_pincode(self.pincode):
			frappe.throw(_("Enter a valid 6-digit pincode."), title=_("Invalid Pincode"))
		for field in ("city", "address"):
			self.set(field, (self.get(field) or "").strip() or None)
		if self.address and len(self.address) > 500:
			frappe.throw(_("Address must be 500 characters or fewer."))

	def validate_system_fields(self):
		# mobile_verified is reset above when the number changes; everything else is system-set only.
		skip = ("mobile_verified",) if self.has_value_changed("mobile_no") else ()
		ensure_unchanged(self, [f for f in SYSTEM_FIELDS if f not in skip])

	def stamp_marketing_consent(self):
		"""Record when product-news consent was given or withdrawn (PP-01 / PP-16)."""
		if self.marketing_consent if self.is_new() else self.has_value_changed("marketing_consent"):
			self.marketing_consent_on = now_datetime()

	def on_update(self):
		if self.has_value_changed("full_name"):
			first_name, _sep, last_name = self.full_name.partition(" ")
			frappe.db.set_value(
				"User",
				self.user,
				{"first_name": first_name, "last_name": last_name or None, "full_name": self.full_name},
			)
