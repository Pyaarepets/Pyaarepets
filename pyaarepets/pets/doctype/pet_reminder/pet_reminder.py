# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import getdate, today

from pyaarepets.utils.validation import clean_text


class PetReminder(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		completed_on: DF.Date | None
		due_date: DF.Date
		health_record: DF.Link | None
		last_notified_on: DF.Date | None
		naming_series: DF.Literal["REM-.YYYY.-"]
		pet: DF.Link
		pet_parent: DF.Link | None
		status: DF.Literal["Upcoming", "Snoozed", "Done"]
		title: DF.Data
	# end: auto-generated types

	def validate(self):
		self.title = clean_text(self.title)
		if not 1 <= len(self.title) <= 100:
			frappe.throw(_("Add a short title (up to 100 characters)."), title=_("Invalid Title"))
		if self.status == "Snoozed" and getdate(self.due_date) < getdate(today()):
			frappe.throw(_("Snooze to a date from today onwards."))
		self.completed_on = (self.completed_on or today()) if self.status == "Done" else None
		if (
			self.health_record
			and frappe.db.get_value("Pet Health Record", self.health_record, "pet") != self.pet
		):
			frappe.throw(_("A reminder can only link to a record of the same pet."))
