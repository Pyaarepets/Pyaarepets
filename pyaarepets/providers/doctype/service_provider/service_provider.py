# Copyright (c) 2026, PyaarePets and contributors
# For license information, please see license.txt

import re

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt, get_time, getdate, now_datetime, today

from pyaarepets.services.guards import ensure_unchanged, system_update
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
MAX_PHOTOS = 10
MAX_BRANCHES = 20
# Copied to a new branch; the owner can change them there afterwards.
BRANCH_COPY_FIELDS = (
	"business_name", "owner_name", "established_year", "email", "description", "photo", "whatsapp",
	"website", "instagram", "facebook", "home_visit", "doorstep_delivery", "store_pickup",
	"alt_contact_name", "alt_contact_phone", "employee_count", "service_radius_km",
)
BRANCH_COPY_TABLES = ("categories", "subcategories", "answers", "rates", "hours", "holidays", "gallery")
LINK_FIELDS = ("website", "instagram", "facebook")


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
		self.user = self.user or frappe.session.user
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
		self.validate_branch()
		self.validate_profile()
		self.validate_gallery()
		self.validate_answers()
		self.validate_evidence_review()
		self.validate_rates()
		self.validate_hours()
		self.validate_holidays()

	def validate_branch(self):
		self.is_branch = 1 if self.main_business else 0
		if not self.is_new():
			if self.has_value_changed("main_business"):
				frappe.throw(_("A branch can't be moved to another business."))
			return
		if self.main_business:
			main = frappe.db.get_value(
				"Service Provider", self.main_business, ["user", "is_branch", "status"], as_dict=True
			)
			# Never attach a branch to someone else's business.
			if not main or main.user != self.user or main.is_branch or main.status == "Suspended":
				frappe.throw(_("Choose your own main business."), frappe.PermissionError)
			if frappe.db.count("Service Provider", {"main_business": self.main_business}) >= MAX_BRANCHES:
				frappe.throw(_("You can add up to {0} branches.").format(MAX_BRANCHES))
		elif frappe.db.exists("Service Provider", {"user": self.user}):
			frappe.throw(_("You already have a business. Add a branch instead."))

	def validate_profile(self):
		self.owner_name = clean_text(self.owner_name) or None
		self.whatsapp = (self.whatsapp or "").strip() or None
		if self.whatsapp and not 10 <= len(re.sub(r"\D", "", self.whatsapp)) <= 13:
			frappe.throw(_("Enter a valid WhatsApp number."))
		for field in LINK_FIELDS:
			link = (self.get(field) or "").strip()
			# Only https: these are shown as links, so "javascript:" and the like must never be stored.
			if link and not re.fullmatch(r"https://[^\s<>\"']{3,130}", link):
				frappe.throw(_("Links must start with https://"))
			self.set(field, link or None)
		if self.established_year and not 1900 <= self.established_year <= getdate().year:
			frappe.throw(_("Enter a valid year of establishment."))
		if not (-90 <= flt(self.latitude) <= 90 and -180 <= flt(self.longitude) <= 180):
			frappe.throw(_("The map location is not valid."))
		for field in ("employee_count", "service_radius_km", "consultation_fee", "experience_years", "boarding_capacity", "pets_per_walk"):
			if flt(self.get(field)) < 0:
				frappe.throw(_("Numbers can't be negative."))

	def validate_answers(self):
		"""Answers must belong to a question the admin set on one of this business's categories."""
		if not self.answers:
			return
		types = {(q.parent, q.question): q.answer_type for q in category_questions(self.category_names())}
		# Drop answers whose question or category is no longer there, unless nothing ever matched it.
		before = self.get_doc_before_save()
		old = {(r.category, r.question) for r in before.answers} if before else set()
		self.answers = [r for r in self.answers if (r.category, r.question) in types or (r.category, r.question) not in old]
		for row in self.answers:
			kind = types.get((row.category, row.question))
			row.answer = clean_text(row.answer)[:140]
			if not kind:
				frappe.throw(_("That question isn't asked for your categories."))
			if kind == "Number" and row.answer and not row.answer.isdigit():
				frappe.throw(_("{0}: enter a number.").format(row.question))

	def validate_gallery(self):
		if len(self.gallery) > MAX_PHOTOS:
			frappe.throw(_("You can add up to {0} photos.").format(MAX_PHOTOS))
		before = self.get_doc_before_save()
		known = {row.image for row in before.gallery} if before else set()
		for row in self.gallery:
			# A new photo must be a public file uploaded to this business, not any URL.
			if row.image not in known and not (
				row.image.startswith("/files/")
				and frappe.db.exists(
					"File",
					{
						"file_url": row.image,
						"attached_to_doctype": self.doctype,
						"attached_to_name": ("in", [self.name or "", self.main_business or ""]),
					},
				)
			):
				frappe.throw(_("Upload gallery photos from this page."))

	def validate_subcategories(self):
		chosen = {row.service_subcategory for row in self.subcategories}
		if not chosen:
			return
		allowed = frappe.get_all(
			"Service Subcategory",
			filters={"name": ("in", list(chosen)), "category": ("in", self.category_names())},
			pluck="name",
		)
		if chosen - set(allowed):
			frappe.throw(_("Choose subcategories from your categories only."))

	def has_expired_documents(self) -> bool:
		return any(
			row.is_mandatory and row.expires_on and getdate(row.expires_on) < getdate()
			for row in self.evidence
		)

	def category_names(self) -> list[str]:
		return sorted({row.service_category for row in self.categories})

	def validate_categories(self):
		if not self.categories:
			frappe.throw(_("Choose at least one category."))
		self.validate_subcategories()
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
		"""Only reviewers mark evidence; a newly uploaded file goes back to Pending."""
		before = self.get_doc_before_save()
		old = {row.name: row for row in before.evidence} if before else {}
		is_reviewer = bool(REVIEWER_ROLES & set(frappe.get_roles())) or frappe.flags.pyaarepets_system_update
		for row in self.evidence:
			previous = old.get(row.name)
			if previous and previous.file != row.file:
				row.review_status, row.reviewer_note = "Pending", None
			if not is_reviewer and str(row.expires_on or "") != str((previous.expires_on if previous else "") or ""):
				frappe.throw(_("Only the verification team can set expiry dates."))
			if previous and previous.file != row.file:
				continue
			if not is_reviewer and _review(row) != (_review(previous) if previous else ("Pending", None)):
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
			row.pet_type, row.price_type = row.pet_type or "All", row.price_type or "Fixed"
			row.description = clean_text(row.description)[:200]
			if flt(row.duration_minutes) < 0 or flt(row.amount) < 0:
				frappe.throw(_("Numbers can't be negative."))
			key = (row.service, row.breed or "", row.pet_type)
			if row.service not in offered:
				frappe.throw(_("{0} isn't a service in your categories.").format(row.service))
			if key in seen:
				frappe.throw(
					_("{0} for {1} is already on the rate card.").format(
						row.service, row.breed or _("all breeds")
					)
				)
			if row.price_type != "Custom quote" and flt(row.amount) <= 0:
				frappe.throw(_("Enter a price for {0}.").format(row.service))
			seen.add(key)

	def validate_holidays(self):
		dates = [str(row.holiday_date) for row in self.holidays]
		if len(dates) != len(set(dates)):
			frappe.throw(_("Each holiday date can appear only once."))
		for row in self.holidays:
			row.reason = clean_text(row.reason)[:80]

	def validate_hours(self):
		days = [row.day for row in self.hours]
		if len(days) != len(set(days)):
			frappe.throw(_("Each day can appear only once in opening hours."))
		for row in self.hours:
			if row.is_closed:
				row.opens_at = row.closes_at = row.break_from = row.break_to = None
			elif not (row.opens_at and row.closes_at) or str(row.closes_at) <= str(row.opens_at):
				frappe.throw(_("{0}: closing time must be after opening time.").format(_(row.day)))
			elif row.break_from or row.break_to:
				times = [
					get_time(t) if t else None
					for t in (row.opens_at, row.break_from, row.break_to, row.closes_at)
				]
				if None in times or not times[0] < times[1] < times[2] < times[3]:
					frappe.throw(_("{0}: the break must be within opening hours.").format(_(row.day)))

	def missing_evidence(self) -> list[str]:
		return [row.evidence_name for row in self.evidence if row.is_mandatory and not row.file]

	def submit_for_review(self):
		if self.status not in EDITABLE_STATUSES:
			frappe.throw(_("This application has already been submitted."))
		if missing := self.missing_evidence():
			frappe.throw(_("Upload these documents first: {0}").format(", ".join(missing)))
		if not all((self.owner_name, self.city, self.state, self.pincode)):
			frappe.throw(_("Add the owner's name, city, state and pincode before you apply."))
		if not (clean_text(self.description) and self.email):
			frappe.throw(_("Add a description and business email before you apply."))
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
		notify(
			self.user,
			_("Your application for {0} is now {1}").format(self.business_name, _(status).lower()),
			self,
			"/business",
		)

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


def _review(row) -> tuple[str, str | None]:
	return row.review_status or "Pending", row.reviewer_note or None


def category_questions(categories: list[str]) -> list[dict]:
	return frappe.get_all(
		"Service Category Question",
		filters={"parenttype": "Service Category", "parent": ("in", categories or [""])},
		fields=["parent", "question", "answer_type", "show_to_parents"],
		order_by="parent asc, idx asc",
	)
