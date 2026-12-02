# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import re

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, today

from pyaarepets.utils.validation import clean_text

MICROCHIP = re.compile(r"^[0-9A-Za-z]{9,15}$")
# Records that belong to a pet and go when the pet is deleted. Enquiries stay (the provider's history),
# so a pet with enquiries can only be archived.
DEPENDENT_DOCTYPES = ("Pet Reminder", "Pet Passport Share", "Pet Health Record")


class Pet(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		breed: DF.Data | None
		date_of_birth: DF.Date | None
		microchip_id: DF.Data | None
		naming_series: DF.Literal["PET-.YYYY.-"]
		pet_name: DF.Data
		pet_parent: DF.Link
		photo: DF.AttachImage | None
		sex: DF.Literal["Unknown", "Male", "Female"]
		species: DF.Literal["Dog", "Cat", "Bird", "Rabbit", "Fish", "Other"]
		status: DF.Literal["Active", "Archived"]
		sterilised: DF.Check
	# end: auto-generated types

	def before_insert(self):
		# Pets and their health data are stored only after the privacy notice is accepted (PP-01).
		if not frappe.db.get_value("Pet Parent", self.pet_parent, "privacy_accepted_on"):
			frappe.throw(_("Finish setting up your account (privacy choices) before adding a pet."))

	def validate(self):
		self.pet_name = clean_text(self.pet_name)
		if not 1 <= len(self.pet_name) <= 40:
			frappe.throw(_("Add your pet's name (1 to 40 characters)."), title=_("Invalid Name"))
		self.breed = clean_text(self.breed) or None
		self.microchip_id = (self.microchip_id or "").replace(" ", "") or None
		if self.microchip_id and not MICROCHIP.match(self.microchip_id):
			frappe.throw(_("A microchip ID has 9 to 15 letters or digits."), title=_("Invalid Microchip ID"))
		if self.date_of_birth and getdate(self.date_of_birth) > getdate(today()):
			frappe.throw(_("Date of birth can't be in the future."), title=_("Invalid Date"))

	def on_trash(self):
		if frappe.db.exists("Service Enquiry", {"pet": self.name}):
			frappe.throw(
				_("{0} has enquiries with providers, so it can't be deleted. Archive it instead.").format(
					self.pet_name
				),
				frappe.LinkExistsError,
			)
		for doctype in DEPENDENT_DOCTYPES:
			for name in frappe.get_all(doctype, filters={"pet": self.name}, pluck="name"):
				frappe.delete_doc(doctype, name, ignore_permissions=True)
