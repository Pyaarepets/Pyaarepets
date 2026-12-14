# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class PushSubscription(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		auth: DF.Data
		endpoint: DF.SmallText
		p256dh: DF.Data
		user: DF.Link | None
	# end: auto-generated types

	def before_insert(self):
		"""One row per browser: it belongs to whoever signed in on it last."""
		self.user = frappe.session.user
		frappe.db.delete("Push Subscription", {"endpoint": self.endpoint})
