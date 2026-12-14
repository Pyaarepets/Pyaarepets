# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class WebPushSettings(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		vapid_private_key: DF.Password | None
		vapid_public_key: DF.Data | None
	# end: auto-generated types
