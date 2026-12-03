# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class ServiceProviderEvidence(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		evidence_name: DF.Data
		file: DF.Attach | None
		is_mandatory: DF.Check
		parent: DF.Data
		parentfield: DF.Data
		parenttype: DF.Data
		review_status: DF.Literal["Pending", "Accepted", "Rejected"]
		reviewer_note: DF.Data | None
	# end: auto-generated types

	pass
