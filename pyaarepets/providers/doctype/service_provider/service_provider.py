# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import re

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt, now_datetime, today

from pyaarepets.services.guards import clear_system_fields, ensure_unchanged, system_update
from pyaarepets.services.notifications import notify
from pyaarepets.utils.validation import clean_text, is_valid_pincode

# Set by the verification workflow only.
SYSTEM_FIELDS = (
	"status",
	"submitted_on",
	"verified_on",
	"verified_by",
	"decision_reason_code",
	"decision_note",
)
# Changed by the verification team only (record_decision or Desk).
REVIEW_FIELDS = ("assigned_verifier", "verification_history")
REVIEWER_ROLES = frozenset({"Verifier", "System Manager"})
REASON_CODES = (
	"DOCUMENT_EXPIRED",
	"MISSING_DOCUMENT",
	"ILLEGIBLE_DOCUMENT",
	"ADDRESS_MISMATCH",
	"IDENTITY_MISMATCH",
	"REGISTRATION_INVALID",
	"REPEATED_COMPLAINTS",
)
# decision: (allowed from, new status)
DECISIONS = {
	"start_review": ({"Submitted"}, "Under Review"),
	"approve": ({"Submitted", "Under Review"}, "Approved"),
	"more_info": ({"Submitted", "Under Review"}, "More Info Needed"),
	"reject": ({"Submitted", "Under Review"}, "Rejected"),
	"suspend": ({"Approved"}, "Suspended"),
	"reinstate": ({"Suspended"}, "Approved"),
}
EDITABLE_STATUSES = frozenset({"Draft", "More Info Needed"})
MIN_REASON_LENGTH = 5


class ServiceProvider(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		from pyaarepets.providers.doctype.service_provider_category.service_provider_category import (
			ServiceProviderCategory,
		)
		from pyaarepets.providers.doctype.service_provider_evidence.service_provider_evidence import (
			ServiceProviderEvidence,
		)
		from pyaarepets.providers.doctype.service_provider_hours.service_provider_hours import (
			ServiceProviderHours,
		)
		from pyaarepets.providers.doctype.service_provider_rate.service_provider_rate import (
			ServiceProviderRate,
		)
		from pyaarepets.providers.doctype.service_provider_verification_log.service_provider_verification_log import (
			ServiceProviderVerificationLog,
		)

		accepting_enquiries: DF.Check
		address: DF.SmallText | None
		area: DF.Data
		areas_served: DF.Data | None
		assigned_verifier: DF.Link | None
		business_name: DF.Data
		categories: DF.TableMultiSelect[ServiceProviderCategory]
		city: DF.Data | None
		decision_note: DF.SmallText | None
		decision_reason_code: DF.Data | None
		description: DF.SmallText | None
		email: DF.Data | None
		evidence: DF.Table[ServiceProviderEvidence]
		hours: DF.Table[ServiceProviderHours]
		naming_series: DF.Literal["SP-.YYYY.-"]
		phone: DF.Data
		photo: DF.AttachImage | None
		pincode: DF.Data | None
		rates: DF.Table[ServiceProviderRate]
		state: DF.Literal[
			"Andaman and Nicobar Islands",
			"Andhra Pradesh",
			"Arunachal Pradesh",
			"Assam",
			"Bihar",
			"Chandigarh",
			"Chhattisgarh",
			"Dadra and Nagar Haveli and Daman and Diu",
			"Delhi",
			"Goa",
			"Gujarat",
			"Haryana",
			"Himachal Pradesh",
			"Jammu and Kashmir",
			"Jharkhand",
			"Karnataka",
			"Kerala",
			"Ladakh",
			"Lakshadweep Islands",
			"Madhya Pradesh",
			"Maharashtra",
			"Manipur",
			"Meghalaya",
			"Mizoram",
			"Nagaland",
			"Odisha",
			"Puducherry",
			"Punjab",
			"Rajasthan",
			"Sikkim",
			"Tamil Nadu",
			"Telangana",
			"Tripura",
			"Uttar Pradesh",
			"Uttarakhand",
			"West Bengal",
		]
		status: DF.Literal[
			"Draft", "Submitted", "Under Review", "More Info Needed", "Approved", "Rejected", "Suspended"
		]
		submitted_on: DF.Datetime | None
		user: DF.Link
		verification_history: DF.Table[ServiceProviderVerificationLog]
		verified_by: DF.Link | None
		verified_on: DF.Date | None
	# end: auto-generated types

	def before_insert(self):
		"""A new application starts as a Draft with no review history; only the review workflow fills it."""
		self.user = self.user or frappe.session.user
		clear_system_fields(self, (*SYSTEM_FIELDS, *REVIEW_FIELDS))
		self.status = "Draft"

	def validate(self):
		self.business_name = clean_text(self.business_name)
		if not 2 <= len(self.business_name) <= 100:
			frappe.throw(_("Business name must be between 2 and 100 characters."))
		self.area = clean_text(self.area)
		self.phone = (self.phone or "").strip()
		if len(re.sub(r"\D", "", self.phone)) < 10:
			frappe.throw(_("Enter a valid phone number with at least 10 digits."), title=_("Invalid Phone"))
		self.pincode = (self.pincode or "").strip() or None
		if self.pincode and not is_valid_pincode(self.pincode):
			frappe.throw(_("Enter a valid 6-digit pincode."), title=_("Invalid Pincode"))
		self.validate_categories()
		ensure_unchanged(self, SYSTEM_FIELDS)
		self.validate_evidence_review()
		self.validate_rates()
		self.validate_hours()

	def category_names(self) -> list[str]:
		return sorted({row.service_category for row in self.categories})

	def validate_categories(self):
		if not self.categories:
			frappe.throw(_("Choose at least one category."))
		before = self.get_doc_before_save()
		if before and before.category_names() != self.category_names():
			if self.status not in EDITABLE_STATUSES:
				frappe.throw(_("Categories can't change after the application is submitted."))
		if self.status in EDITABLE_STATUSES:
			self.sync_evidence_checklist()

	def sync_evidence_checklist(self):
		"""Add every document the chosen categories require; uploaded documents are kept."""
		have = {row.evidence_name: row for row in self.evidence}
		for row in frappe.get_all(
			"Service Category Evidence",
			filters={"parent": ("in", self.category_names()), "parenttype": "Service Category"},
			fields=["evidence_name", "is_mandatory"],
			order_by="parent asc, idx asc",
		):
			if row.evidence_name in have:
				have[row.evidence_name].is_mandatory |= row.is_mandatory
			else:
				have[row.evidence_name] = self.append(
					"evidence",
					{
						"evidence_name": row.evidence_name,
						"is_mandatory": row.is_mandatory,
						"review_status": "Pending",
					},
				)

	def validate_evidence_review(self):
		"""Only reviewers mark evidence, assign a verifier or add to the history; a newly uploaded file goes back to Pending."""
		before = self.get_doc_before_save()
		old = {row.name: row for row in before.evidence} if before else {}
		is_reviewer = bool(REVIEWER_ROLES & set(frappe.get_roles())) or frappe.flags.pyaarepets_system_update
		if before and not is_reviewer and _review_fields(before) != _review_fields(self):
			frappe.throw(_("Only the verification team can change the review history."))
		for row in self.evidence:
			previous = old.get(row.name)
			if previous and previous.file != row.file:
				row.review_status, row.reviewer_note = "Pending", None
			elif not is_reviewer and _review(row) != (_review(previous) if previous else ("Pending", None)):
				frappe.throw(_("Only the verification team can review evidence."))

	def validate_rates(self):
		offered = (
			set(
				frappe.get_all(
					"Service",
					filters={
						"name": ("in", {row.service for row in self.rates}),
						"category": ("in", self.category_names()),
					},
					pluck="name",
				)
			)
			if self.rates
			else set()
		)
		seen = set()
		for row in self.rates:
			key = (row.service, row.breed or "")
			if row.service not in offered:
				frappe.throw(_("{0} isn't a service in your categories.").format(row.service))
			if key in seen:
				frappe.throw(
					_("{0} for {1} is already on the rate card.").format(
						row.service, row.breed or _("all breeds")
					)
				)
			if flt(row.amount) <= 0:
				frappe.throw(_("Enter a price for {0}.").format(row.service))
			seen.add(key)

	def validate_hours(self):
		days = [row.day for row in self.hours]
		if len(days) != len(set(days)):
			frappe.throw(_("Each day can appear only once in opening hours."))
		for row in self.hours:
			if row.is_closed:
				row.opens_at = row.closes_at = None
			elif not (row.opens_at and row.closes_at) or str(row.closes_at) <= str(row.opens_at):
				frappe.throw(_("{0}: closing time must be after opening time.").format(_(row.day)))

	def missing_evidence(self) -> list[str]:
		return [row.evidence_name for row in self.evidence if row.is_mandatory and not row.file]

	def submit_for_review(self):
		if self.status not in EDITABLE_STATUSES:
			frappe.throw(_("This application has already been submitted."))
		if missing := self.missing_evidence():
			frappe.throw(_("Upload these documents first: {0}").format(", ".join(missing)))
		self.set_status("Submitted", note=_("Application submitted"))
		self.submitted_on = now_datetime()
		with system_update():
			self.save()

	@frappe.whitelist()
	def record_decision(self, decision: str, note: str, reason_code: str | None = None):
		"""Verifier decision (AD-05); every decision needs a written reason and is kept in the history."""
		if not REVIEWER_ROLES & set(frappe.get_roles()):
			frappe.throw(_("Only the verification team can make this decision."), frappe.PermissionError)
		if decision not in DECISIONS:
			frappe.throw(_("Unknown decision."))
		allowed_from, status = DECISIONS[decision]
		if self.status not in allowed_from:
			frappe.throw(_("A {0} application can't be changed that way.").format(_(self.status)))
		note = clean_text(note)
		if decision != "start_review" and len(note) < MIN_REASON_LENGTH:
			frappe.throw(_("Write the reason (at least {0} characters).").format(MIN_REASON_LENGTH))
		if decision in ("more_info", "reject", "suspend") and reason_code not in REASON_CODES:
			frappe.throw(_("Choose a reason code."))

		if decision == "approve":
			self.verified_on = today()
			self.verified_by = frappe.session.user
		if decision in ("start_review", "approve"):
			self.assigned_verifier = self.assigned_verifier or frappe.session.user
		self.decision_reason_code = reason_code if decision != "approve" else None
		self.decision_note = note or None
		self.set_status(status, reason_code=self.decision_reason_code, note=note)
		with system_update():
			self.save()
		notify(self.user, self.decision_subject(decision), self, "/business")

	def decision_subject(self, decision: str) -> str:
		"""What the business owner is told about a verification decision."""
		name = self.business_name
		return {
			"start_review": _("Your application for {0} is under review").format(name),
			"approve": _("{0} is approved and now listed on PyaarePets").format(name),
			"more_info": _("We need more information to review {0}").format(name),
			"reject": _("Your application for {0} was not approved").format(name),
			"suspend": _("Your listing for {0} has been suspended").format(name),
			"reinstate": _("Your listing for {0} is live again").format(name),
		}[decision]

	def set_status(self, status: str, reason_code: str | None = None, note: str | None = None):
		self.status = status
		self.append(
			"verification_history",
			{
				"status": status,
				"reason_code": reason_code,
				"note": note,
				"changed_by": frappe.session.user,
				"changed_on": now_datetime(),
			},
		)


def _review_fields(doc) -> tuple:
	history = [
		(r.status, r.reason_code, r.note, r.changed_by, str(r.changed_on)) for r in doc.verification_history
	]
	return doc.assigned_verifier, history


def _review(row) -> tuple[str, str | None]:
	return row.review_status or "Pending", row.reviewer_note or None
