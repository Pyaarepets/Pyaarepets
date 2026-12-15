# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import re

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, today

from pyaarepets.utils.pets import completeness
from pyaarepets.utils.validation import clean_text

MICROCHIP = re.compile(r"^[0-9A-Za-z]{9,15}$")
# Deleted with the pet. Enquiries are the provider's history and are kept without the pet.
DEPENDENT_DOCTYPES = ("Pet Reminder", "Pet Passport Share", "Pet Health Record")


class Pet(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		breed: DF.Link | None
		completeness: DF.Percent
		date_of_birth: DF.Date | None
		latest_weight_kg: DF.Float
		latest_weight_on: DF.Date | None
		microchip_id: DF.Data | None
		missing_details: DF.SmallText | None
		naming_series: DF.Literal["PET-.YYYY.-"]
		pet_name: DF.Data
		pet_parent: DF.Link
		photo: DF.AttachImage | None
		record_count: DF.Int
		sex: DF.Literal["Unknown", "Male", "Female"]
		species: DF.Literal["Dog", "Cat", "Bird", "Rabbit", "Fish", "Other"]
		sterilised: DF.Check
	# end: auto-generated types

	def before_insert(self):
		self.pet_parent = self.pet_parent or frappe.db.get_value(
			"Pet Parent", {"user": frappe.session.user}, "name"
		)
		if not self.pet_parent:
			frappe.throw(_("Only Pet Parents can add pets."), frappe.PermissionError)

	def validate(self):
		self.pet_name = clean_text(self.pet_name)
		if not 1 <= len(self.pet_name) <= 40:
			frappe.throw(_("Add your pet's name (1 to 40 characters)."), title=_("Invalid Name"))
		self.microchip_id = (self.microchip_id or "").replace(" ", "") or None
		if self.microchip_id and not MICROCHIP.match(self.microchip_id):
			frappe.throw(_("A microchip ID has 9 to 15 letters or digits."), title=_("Invalid Microchip ID"))
		if self.date_of_birth and getdate(self.date_of_birth) > getdate(today()):
			frappe.throw(_("Date of birth can't be in the future."), title=_("Invalid Date"))
		if self.breed and frappe.db.get_value("Breed", self.breed, "species") != self.species:
			frappe.throw(_("{0} is not a {1} breed.").format(self.breed, _(self.species).lower()))
		self.set_summary()

	def on_trash(self):
		"""Delete everything that belongs to the pet; enquiries stay with providers, without the pet."""
		for name in frappe.get_all("Service Enquiry", filters={"pet": self.name}, pluck="name"):
			frappe.get_doc("Service Enquiry", name).detach_deleted_pet()
		for doctype in DEPENDENT_DOCTYPES:
			for name in frappe.get_all(doctype, filters={"pet": self.name}, pluck="name"):
				doc = frappe.get_doc(doctype, name)
				doc.flags.deleting_pet = True
				doc.delete()

	def set_summary(self):
		"""Completeness, latest weight and record count, stored so lists need no extra queries."""
		records = (
			[]
			if self.is_new()
			else frappe.get_all(
				"Pet Health Record",
				filters={"pet": self.name},
				fields=["record_type", "record_date", "weight_kg"],
				order_by="record_date desc",
			)
		)
		self.completeness, missing = completeness(self.as_dict(), {r.record_type for r in records})
		self.missing_details = ", ".join(missing) or None
		weight = next((r for r in records if r.record_type == "Weight"), None)
		self.latest_weight_kg = weight.weight_kg if weight else 0
		self.latest_weight_on = weight.record_date if weight else None
		self.record_count = len(records)

	def refresh_summary(self):
		self.set_summary()
		self.db_set(
			{
				f: self.get(f)
				for f in (
					"completeness",
					"missing_details",
					"latest_weight_kg",
					"latest_weight_on",
					"record_count",
				)
			},
			update_modified=False,
		)
