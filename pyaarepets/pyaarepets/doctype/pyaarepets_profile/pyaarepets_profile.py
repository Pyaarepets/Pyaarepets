import re

import frappe
from frappe import _
from frappe.model.document import Document

from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile

PINCODE = re.compile(r"^[1-9]\d{5}$")
IMMUTABLE_FIELDS = ("user", "mobile_no", "account_type", "accepted_terms_on")


class PyaarePetsProfile(Document):
	def validate(self):
		self.full_name = " ".join((self.full_name or "").split())
		if not 2 <= len(self.full_name) <= 80:
			frappe.throw(_("Full name must be between 2 and 80 characters."))

		try:
			self.mobile_no = normalize_indian_mobile(self.mobile_no)
		except InvalidMobileNumber as e:
			frappe.throw(_(str(e)))

		if self.email:
			self.email = self.email.strip().lower()
			if frappe.db.exists(self.doctype, {"email": self.email, "name": ("!=", self.name)}):
				frappe.throw(_("This email is already used by another account."))

		self.pincode = (self.pincode or "").strip() or None
		if self.pincode and not PINCODE.match(self.pincode):
			frappe.throw(_("Enter a valid 6-digit pincode."))

		for field in ("city", "address"):
			value = (self.get(field) or "").strip()
			self.set(field, value or None)
		if self.address and len(self.address) > 500:
			frappe.throw(_("Address is too long."))

		if not self.is_new() and not frappe.flags.pyaarepets_allow_identity_change:
			for field in IMMUTABLE_FIELDS:
				if self.has_value_changed(field):
					frappe.throw(_("{0} cannot be changed.").format(self.meta.get_label(field)))

	def on_update(self):
		if self.has_value_changed("full_name"):
			first_name, _sep, last_name = self.full_name.partition(" ")
			frappe.db.set_value(
				"User",
				self.user,
				{"first_name": first_name, "last_name": last_name or None, "full_name": self.full_name},
			)
