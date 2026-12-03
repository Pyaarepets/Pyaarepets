# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class Breed(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		breed_name: DF.Data
		species: DF.Literal["Dog", "Cat", "Bird", "Rabbit", "Fish", "Other"]
	# end: auto-generated types

	pass
