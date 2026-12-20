# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import get_datetime, now_datetime

from pyaarepets.services.guards import clear_system_fields, ensure_unchanged, system_update
from pyaarepets.utils.passport import hash_token, new_token

SYSTEM_FIELDS = ("status", "revoked_on", "view_count", "last_viewed_on", "token_hash")


class PetPassportShare(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		expires_on: DF.Datetime | None
		last_viewed_on: DF.Datetime | None
		naming_series: DF.Literal["PSH-.YYYY.-"]
		pet: DF.Link
		pet_parent: DF.Link | None
		revoked_on: DF.Datetime | None
		share_age: DF.Check
		share_allergies: DF.Check
		share_deworming: DF.Check
		share_microchip: DF.Check
		share_phone: DF.Check
		share_photo: DF.Check
		share_vaccinations: DF.Check
		status: DF.Literal["Active", "Revoked"]
		token: DF.Password | None
		token_hash: DF.Data | None
		view_count: DF.Int
	# end: auto-generated types

	def before_insert(self):
		clear_system_fields(self, SYSTEM_FIELDS)
		self.status = "Active"
		self.token = new_token()
		self.token_hash = hash_token(self.token)

	def validate(self):
		ensure_unchanged(self, SYSTEM_FIELDS)
		if self.is_new() and self.expires_on and get_datetime(self.expires_on) <= now_datetime():
			frappe.throw(_("The expiry must be in the future."))

	def after_insert(self):
		# One live link per pet: a new link turns off the old one.
		for name in frappe.get_all(
			self.doctype,
			filters={"pet": self.pet, "status": "Active", "name": ("!=", self.name)},
			pluck="name",
		):
			frappe.get_doc(self.doctype, name).revoke()

	@property
	def is_live(self) -> bool:
		return self.status == "Active" and (
			not self.expires_on or get_datetime(self.expires_on) > now_datetime()
		)

	def get_link_token(self) -> str:
		return self.get_password("token")

	def revoke(self):
		if self.status == "Revoked":
			return
		self.status = "Revoked"
		self.revoked_on = now_datetime()
		with system_update():
			self.save()

	def record_view(self):
		self.db_set(
			{"view_count": (self.view_count or 0) + 1, "last_viewed_on": now_datetime()},
			update_modified=False,
		)
