# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase

from pyaarepets.tests.utils import make_master, make_pet_parent, make_provider

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, providers and the seeded Service Categories are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Service Category"]


def make_verifier() -> str:
	email = f"verifier.{frappe.generate_hash(length=6)}@example.com"
	user = frappe.get_doc({"doctype": "User", "email": email, "first_name": "Meera", "send_welcome_email": 0})
	user.append("roles", {"role": "Verifier"})
	user.insert(ignore_permissions=True)
	return user.name


class IntegrationTestServiceProvider(IntegrationTestCase):
	"""
	Integration tests for ServiceProvider.
	Use this class for testing interactions between multiple components.
	"""

	def tearDown(self):
		frappe.set_user("Administrator")

	def submitted(self):
		doc = frappe.get_doc("Service Provider", make_provider(status="Draft"))
		for row in doc.evidence:
			row.file = "/private/files/evidence.pdf"
		doc.save()
		doc.submit_for_review()
		return doc

	def test_new_application_is_draft_with_category_checklist(self):
		doc = frappe.get_doc("Service Provider", make_provider(status="Draft"))
		self.assertEqual(doc.status, "Draft")
		self.assertEqual(
			[e.evidence_name for e in doc.evidence],
			["Owner identity", "Business registration", "Address proof", "Premises photos"],
		)
		self.assertTrue(all(e.review_status == "Pending" for e in doc.evidence))

	def test_submit_needs_all_mandatory_evidence(self):
		doc = frappe.get_doc("Service Provider", make_provider(status="Draft"))
		with self.assertRaises(frappe.ValidationError):
			doc.submit_for_review()
		self.assertEqual(self.submitted().status, "Submitted")

	def test_owner_cannot_change_status_or_review_evidence(self):
		doc = self.submitted()
		frappe.set_user(doc.user)
		for change in (
			lambda d: d.set("status", "Approved"),
			lambda d: d.set("verified_on", "2020-01-01"),
			lambda d: d.evidence[0].set("review_status", "Accepted"),
		):
			doc.reload()
			change(doc)
			with self.assertRaises(frappe.ValidationError):
				doc.save()

	def test_new_application_starts_without_review_history(self):
		doc = frappe.get_doc(
			"Service Provider",
			make_provider(
				status="Draft",
				verified_on="2020-01-01",
				submitted_on="2020-01-01 10:00:00",
				decision_note="Approved by us",
				verification_history=[{"status": "Approved", "note": "Approved by us"}],
			),
		)
		self.assertEqual(doc.status, "Draft")
		self.assertEqual((doc.verified_on, doc.submitted_on, doc.decision_note), (None, None, None))
		self.assertEqual(doc.verification_history, [])

	def test_owner_cannot_change_review_history_or_verifier(self):
		doc = self.submitted()
		frappe.set_user(doc.user)
		for change in (
			lambda d: d.append("verification_history", {"status": "Approved", "note": "Approved by us"}),
			lambda d: d.set("assigned_verifier", "Administrator"),
		):
			doc.reload()
			change(doc)
			with self.assertRaises(frappe.ValidationError):
				doc.save()

	def test_new_upload_resets_review(self):
		doc = self.submitted()
		doc.evidence[0].review_status = "Rejected"
		doc.save()  # as Administrator (a reviewer)
		frappe.set_user(doc.user)
		doc.reload()
		doc.evidence[0].file = "/private/files/newer.pdf"
		doc.save()
		self.assertEqual(doc.evidence[0].review_status, "Pending")

	def test_decisions_need_reviewer_reason_and_valid_status(self):
		doc = self.submitted()
		frappe.set_user(doc.user)
		with self.assertRaises(frappe.PermissionError):
			doc.record_decision("approve", "Registration and premises reviewed")
		frappe.set_user(make_verifier())
		with self.assertRaises(frappe.ValidationError):
			doc.record_decision("approve", "ok")  # reason too short
		with self.assertRaises(frappe.ValidationError):
			doc.record_decision("more_info", "Please upload a newer address proof")  # no reason code
		with self.assertRaises(frappe.ValidationError):
			doc.record_decision("suspend", "Repeated complaints", "REPEATED_COMPLAINTS")  # not approved yet

	def test_full_verification_flow(self):
		doc = self.submitted()
		verifier = make_verifier()
		frappe.set_user(verifier)
		doc.record_decision("start_review", "")
		doc.record_decision("more_info", "Upload an address proof from the last 3 months", "DOCUMENT_EXPIRED")
		self.assertEqual((doc.status, doc.decision_reason_code), ("More Info Needed", "DOCUMENT_EXPIRED"))

		frappe.set_user(doc.user)
		doc.reload()
		doc.evidence[2].file = "/private/files/new-bill.pdf"
		doc.save()
		doc.submit_for_review()

		frappe.set_user(verifier)
		doc.reload()
		doc.record_decision("approve", "Business registration and premises reviewed")
		self.assertEqual(doc.status, "Approved")
		self.assertEqual((doc.verified_by, doc.assigned_verifier), (verifier, verifier))
		self.assertTrue(doc.verified_on)
		self.assertEqual(
			[h.status for h in doc.verification_history],
			["Submitted", "Under Review", "More Info Needed", "Submitted", "Approved"],
		)
		self.assertTrue(
			frappe.db.exists("Notification Log", {"for_user": doc.user, "document_name": doc.name})
		)

	def test_owner_and_staff_access(self):
		mine = make_provider()
		other = make_provider()
		owner = frappe.db.get_value("Service Provider", mine, "user")
		frappe.set_user(owner)
		self.assertEqual(frappe.get_list("Service Provider", pluck="name"), [mine])
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Service Provider", other).check_permission("read")
		frappe.set_user(make_pet_parent())
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Service Provider", mine).check_permission("read")
		frappe.set_user(make_verifier())
		self.assertTrue({mine, other} <= set(frappe.get_list("Service Provider", pluck="name")))

	def test_hours_and_prices_validated(self):
		for values in (
			{"hours": [{"day": "Monday", "opens_at": "20:00", "closes_at": "10:00"}]},
			{"hours": [{"day": "Monday", "is_closed": 1}, {"day": "Monday", "is_closed": 1}]},
			{"categories": []},
			{"rates": [{"service": "Full groom", "amount": 0}]},
			{"rates": [{"service": "Not a service", "amount": 150}]},
			{"rates": [{"service": "Full groom", "amount": 400}, {"service": "Full groom", "amount": 500}]},
			{"pincode": "012345"},
			{"phone": "12345"},
			{"phone": "not a phone"},
		):
			with self.subTest(values=values), self.assertRaises(frappe.ValidationError):
				make_provider(status="Draft", **values)

	def test_several_categories_need_every_document_once(self):
		doc = frappe.get_doc(
			"Service Provider",
			make_provider(
				status="Draft",
				categories=[{"service_category": "Grooming"}, {"service_category": "Boarding & day-care"}],
			),
		)
		names = [e.evidence_name for e in doc.evidence]
		self.assertEqual(len(names), len(set(names)))
		boarding = frappe.get_all(
			"Service Category Evidence", filters={"parent": "Boarding & day-care"}, pluck="evidence_name"
		)
		self.assertTrue({"Owner identity", "Premises photos", *boarding} <= set(names))

	def test_categories_locked_after_submission(self):
		doc = self.submitted()
		frappe.set_user(doc.user)
		doc.append("categories", {"service_category": "Training"})
		with self.assertRaisesRegex(frappe.ValidationError, "can't change after"):
			doc.save()

	def test_rates_only_for_services_in_the_categories(self):
		make_master("Service", "Boarding night", category="Boarding & day-care")
		with self.assertRaisesRegex(frappe.ValidationError, "isn't a service in your categories"):
			make_provider(status="Draft", rates=[{"service": "Boarding night", "amount": 800}])

	def test_rate_card_per_breed_or_all_breeds(self):
		breed = make_master("Breed", "Golden Retriever", species="Dog")
		doc = frappe.get_doc(
			"Service Provider",
			make_provider(
				rates=[
					{"service": "Full groom", "amount": 450},
					{"service": "Full groom", "breed": breed, "amount": 900},
				]
			),
		)
		self.assertEqual([(r.breed, r.amount) for r in doc.rates], [(None, 450), (breed, 900)])

	def test_owner_set_on_insert_and_missing_evidence_from_rows(self):
		doc = frappe.get_doc("Service Provider", make_provider(status="Draft"))
		self.assertTrue(doc.user)
		self.assertEqual(len(doc.missing_evidence()), 4)
		self.assertTrue(all(row.is_mandatory for row in doc.evidence))

	def test_decision_notification_reads_as_a_sentence(self):
		doc = self.submitted()
		doc.record_decision("more_info", "Please upload a newer address proof", "DOCUMENT_EXPIRED")
		self.assertEqual(
			frappe.get_all("Notification Log", filters={"for_user": doc.user}, pluck="subject", limit=1),
			["We need more information to review Paws & Claws Grooming"],
		)
