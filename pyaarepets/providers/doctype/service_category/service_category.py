# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document


class ServiceCategory(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		from pyaarepets.providers.doctype.service_category_evidence.service_category_evidence import (
			ServiceCategoryEvidence,
		)

		category_name: DF.Data
		category_name_gu: DF.Data | None
		checklist_version: DF.Data | None
		evidence: DF.Table[ServiceCategoryEvidence]
		is_active: DF.Check
		sort_order: DF.Int
	# end: auto-generated types

	def validate(self):
		names = [row.evidence_name.strip().lower() for row in self.evidence]
		if len(names) != len(set(names)):
			frappe.throw(_("Each evidence item in the checklist must have a different name."))
