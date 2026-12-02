# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class ServiceProviderService(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		duration: DF.Data | None
		is_active: DF.Check
		parent: DF.Data
		parentfield: DF.Data
		parenttype: DF.Data
		price_from: DF.Currency
		price_to: DF.Currency
		service_name: DF.Data
	# end: auto-generated types

	pass
