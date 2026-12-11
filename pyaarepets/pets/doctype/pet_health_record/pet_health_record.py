# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt, getdate, today

from pyaarepets.utils.validation import clean_text

MAX_WEIGHT_KG = 200
CONDITION = "Allergy / Condition"


class PetHealthRecord(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		attachment: DF.Attach | None
		clinic_or_vet: DF.Data | None
		condition_status: DF.Literal["", "Ongoing", "Resolved"]
		naming_series: DF.Literal["HR-.YYYY.-"]
		next_due_date: DF.Date | None
		notes: DF.SmallText | None
		pet: DF.Link
		pet_parent: DF.Link | None
		record_date: DF.Date
		record_type: DF.Literal[
			"Vaccination", "Deworming", "Vet Visit", "Weight", "Medication", "Allergy / Condition", "Other"
		]
		remind_on_due: DF.Check
		title: DF.Data
		weight_kg: DF.Float
	# end: auto-generated types

	def validate(self):
		self.title = clean_text(self.title)
		if not 1 <= len(self.title) <= 100:
			frappe.throw(_("Enter what was given or done (up to 100 characters)."), title=_("Invalid Title"))
		self.clinic_or_vet = clean_text(self.clinic_or_vet) or None
		if getdate(self.record_date) > getdate(today()):
			frappe.throw(_("The date can't be in the future."), title=_("Invalid Date"))
		if self.next_due_date and getdate(self.next_due_date) <= getdate(self.record_date):
			frappe.throw(_("Next due must be after the record date."), title=_("Invalid Date"))
		if self.record_type != "Weight":
			self.weight_kg = None
		elif not 0 < flt(self.weight_kg) <= MAX_WEIGHT_KG:
			frappe.throw(_("Enter a weight between 0.01 and 200 kg."), title=_("Invalid Weight"))
		if self.record_type == CONDITION:
			# A condition is diagnosed, not due again: no next due or reminder.
			self.condition_status = self.condition_status or "Ongoing"
			self.next_due_date = None
		else:
			self.condition_status = None
		if not self.next_due_date:
			self.remind_on_due = 0

	def after_insert(self):
		if self.remind_on_due:
			frappe.get_doc(
				{
					"doctype": "Pet Reminder",
					"pet": self.pet,
					"title": self.title,
					"due_date": self.next_due_date,
					"health_record": self.name,
				}
			).insert()

	def on_update(self):
		frappe.get_doc("Pet", self.pet).refresh_summary()

	def on_trash(self):
		frappe.db.set_value("Pet Reminder", {"health_record": self.name}, "health_record", None)

	def after_delete(self):
		if not self.flags.deleting_pet:
			frappe.get_doc("Pet", self.pet).refresh_summary()
