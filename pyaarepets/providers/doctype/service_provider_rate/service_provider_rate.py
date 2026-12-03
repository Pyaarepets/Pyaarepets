# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class ServiceProviderRate(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		amount: DF.Currency
		breed: DF.Link | None
		parent: DF.Data
		parentfield: DF.Data
		parenttype: DF.Data
		service: DF.Link
	# end: auto-generated types

	pass
