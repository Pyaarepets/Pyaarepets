"""Find care, enquiries (both sides), the provider's business and support."""

import frappe
from frappe.client import get as rest_get
from frappe.client import insert as rest_insert
from frappe.client import save as rest_save
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, now_datetime

from pyaarepets.api import care, provider, support
from pyaarepets.services import accounts
from pyaarepets.tests.utils import (
	PASSWORD,
	make_master,
	make_pet,
	make_pet_parent,
	make_provider,
	make_record,
	random_email,
)


class TestFindCare(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_visitors_get_no_business_data(self):
		provider = make_provider(area="Vesu")
		frappe.set_user("Guest")
		for method in (care.list_categories, care.search_providers, care.get_provider):
			with self.subTest(method=method.__name__), self.assertRaises(frappe.PermissionError):
				frappe.is_whitelisted(method)
		with self.assertRaises(frappe.PermissionError):
			rest_get("Service Provider", provider)

	def test_visitors_get_only_how_many_businesses_there_are(self):
		frappe.set_user("Guest")
		before = care.count_providers()
		frappe.set_user("Administrator")
		make_provider(categories=[{"service_category": "Grooming"}, {"service_category": "Training"}])
		make_provider(status="Submitted")
		frappe.set_user("Guest")
		frappe.is_whitelisted(care.count_providers)
		after = care.count_providers()
		self.assertEqual(after["total"], before["total"] + 1)
		old, new = ({c["name"]: c["count"] for c in x["categories"]} for x in (before, after))
		for category in ("Grooming", "Training"):
			self.assertEqual(new[category], old.get(category, 0) + 1)
		self.assertNotIn(0, new.values())
		self.assertEqual(list(new.values()), sorted(new.values(), reverse=True))
		# Counts only: nothing that says which business it is.
		self.assertEqual(set(after), {"total", "categories"})
		self.assertTrue(all(set(c) == {"name", "count"} for c in after["categories"]))

	def test_signed_in_people_see_only_approved_providers_with_rate_card(self):
		breed = make_master("Breed", "Golden Retriever", species="Dog")
		approved = make_provider(
			area="Vesu", rates=[{"service": "Full groom", "breed": breed, "amount": 900}]
		)
		pending = make_provider(status="Submitted", area="Vesu")
		make_pet_parent(login=True)
		found = {p["name"]: p for p in care.search_providers(area="Vesu")["providers"]}
		self.assertIn(approved, found)
		self.assertNotIn(pending, found)
		self.assertEqual((found[approved]["price_from"], found[approved]["categories"]), (900, ["Grooming"]))
		self.assertNotIn("verified_on", found[approved])  # the badge shows "Verified" only
		listing = care.get_provider(approved)
		self.assertEqual(listing["rates"], [{"service": "Full groom", "breed": breed, "amount": 900}])
		self.assertNotIn("user", listing)
		self.assertIn("verified_on", listing)  # "Verified by Pyaare Pets, since <month>"
		self.assertNotIn("verified_scope", listing)  # the verifier's approval note stays internal
		with self.assertRaises(frappe.DoesNotExistError):
			care.get_provider(pending)

	def test_search_by_any_of_several_categories(self):
		both = make_provider(
			area="Pal",
			categories=[{"service_category": "Grooming"}, {"service_category": "Boarding & day-care"}],
		)
		make_pet_parent(login=True)
		for category in ("Grooming", "Boarding & day-care"):
			with self.subTest(category=category):
				names = [p["name"] for p in care.search_providers(category=category, area="Pal")["providers"]]
				self.assertEqual(names.count(both), 1)
		self.assertNotIn(
			both, [p["name"] for p in care.search_providers(category="Training", area="Pal")["providers"]]
		)
		self.assertEqual(care.get_provider(both)["categories"], ["Boarding & day-care", "Grooming"])

	def test_search_by_business_name(self):
		shop = make_provider(area="Piplod", business_name="Pawfect Grooming Studio")
		other = make_provider(area="Piplod", business_name="Surat Vet Care")
		make_pet_parent(login=True)
		for query in ("pawfect", "  GROOMING  studio ", "Studio"):
			with self.subTest(query=query):
				names = [p["name"] for p in care.search_providers(area="Piplod", query=query)["providers"]]
				self.assertEqual(names, [shop])
		everyone = [p["name"] for p in care.search_providers(area="Piplod", query="  ")["providers"]]
		self.assertEqual(sorted(everyone), sorted([shop, other]))
		self.assertEqual(care.search_providers(area="Piplod", query="x" * 500)["providers"], [])


class TestEnquiries(IntegrationTestCase):
	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)
		self.pet = make_pet(self.parent, date_of_birth="2023-01-01", breed=None)
		make_record(self.pet, title="Rabies")
		frappe.set_user(self.parent)

	def tearDown(self):
		frappe.set_user("Administrator")

	def send(self, **sharing):
		return rest_insert(
			{
				"doctype": "Service Enquiry",
				"service_provider": self.provider,
				"pet": self.pet,
				"service": "Full groom",
				"message": "Milo needs a full groom.",
				**sharing,
			}
		)

	def test_parent_cannot_enquire_for_someone_elses_pet(self):
		other_pet = make_pet(make_pet_parent())
		frappe.set_user(self.parent)
		with self.assertRaises(frappe.PermissionError):
			rest_insert(
				{
					"doctype": "Service Enquiry",
					"service_provider": self.provider,
					"pet": other_pet,
					"message": "Hello there",
				}
			)

	def test_provider_sees_only_what_was_shared(self):
		self.send(share_vaccinations=1, share_age=0)
		frappe.set_user(self.provider_user)
		[enquiry] = provider.list_business_enquiries()
		self.assertEqual((enquiry["pet_name"], enquiry["shared"]["parent_name"]), ("Milo", "Asha Patel"))
		self.assertEqual([r.title for r in enquiry["shared"]["records"]], ["Rabies"])
		self.assertIsNone(enquiry["shared"]["phone"])
		self.assertIsNone(enquiry["shared"]["date_of_birth"])

	def test_enquiry_stays_in_inbox_after_pet_is_deleted(self):
		self.send(share_vaccinations=1)
		frappe.set_user(self.parent)
		frappe.delete_doc("Pet", self.pet)
		frappe.set_user(self.provider_user)
		[enquiry] = provider.list_business_enquiries()
		self.assertEqual((enquiry["pet_name"], enquiry["status"]), ("Deleted pet", "Cancelled"))
		self.assertEqual(enquiry["shared"]["parent_name"], "Asha Patel")
		self.assertEqual(enquiry["shared"]["records"], [])

	def test_deleting_the_user_deletes_their_pet_data_and_providers_keep_the_enquiry(self):
		self.send(share_vaccinations=1)
		parent = frappe.db.get_value("Pet Parent", {"user": self.parent}, "name")
		frappe.set_user("Administrator")
		frappe.delete_doc("User", self.parent)
		self.assertFalse(frappe.db.exists("User", self.parent))
		self.assertFalse(frappe.db.exists("Pet Parent", parent))
		for doctype in ("Pet", "Pet Health Record", "Pet Reminder", "Pet Passport Share"):
			self.assertFalse(frappe.db.exists(doctype, {"pet_parent": parent}), doctype)
		self.assertFalse(frappe.db.exists("Pet", self.pet))
		frappe.set_user(self.provider_user)
		[enquiry] = provider.list_business_enquiries()
		self.assertEqual((enquiry["pet_name"], enquiry["status"]), ("Deleted pet", "Cancelled"))
		self.assertEqual(enquiry["shared"]["parent_name"], "Deleted account")
		self.assertIsNone(enquiry["shared"]["phone"])

	def test_full_appointment_flow(self):
		name = self.send()["name"]
		frappe.set_user(self.provider_user)
		care.update_enquiry(name, "reply", reply="We can hand-dry him.")
		care.update_enquiry(name, "propose", appointment_on=str(add_days(now_datetime(), 3)))
		frappe.set_user(self.parent)
		self.assertEqual(care.update_enquiry(name, "confirm")["status"], "Confirmed")
		frappe.set_user(self.provider_user)
		self.assertEqual(care.update_enquiry(name, "complete")["status"], "Completed")

	def test_parent_cannot_change_status_or_message_directly(self):
		enquiry = self.send()
		for field, value in (("status", "Confirmed"), ("message", "Changed")):
			with self.subTest(field=field), self.assertRaises(frappe.ValidationError):
				rest_save({**frappe.get_doc("Service Enquiry", enquiry["name"]).as_dict(), field: value})

	def test_others_cannot_act(self):
		name = self.send()["name"]
		frappe.set_user(make_pet_parent())
		with self.assertRaises(frappe.PermissionError):
			care.update_enquiry(name, "cancel")
		with self.assertRaises(frappe.ValidationError):
			care.update_enquiry(name, "explode")


class TestProviderApplication(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_pet_parent_cannot_list_a_business(self):
		make_pet_parent(login=True)
		self.assertFalse(hasattr(provider, "enable_business"))
		with self.assertRaises(frappe.PermissionError):
			rest_insert(
				{
					"doctype": "Service Provider",
					"business_name": "Tails Up",
					"categories": [{"service_category": "Grooming"}],
					"phone": "+919825000001",
					"area": "Piplod",
				}
			)

	def test_business_lists_through_rest_and_submits(self):
		user = accounts.create_account(
			random_email("sp"), "Kunal Desai", accounts.ROLE_SERVICE_PROVIDER, PASSWORD
		)
		frappe.set_user(user)
		doc = rest_insert(
			{
				"doctype": "Service Provider",
				"business_name": "Tails Up",
				"categories": [{"service_category": "Grooming"}],
				"phone": "+919825000001",
				"area": "Piplod",
			}
		)
		self.assertEqual((doc["user"], doc["status"]), (user, "Draft"))
		with self.assertRaises(frappe.ValidationError):
			provider.submit_application(doc["name"])
		for row in doc["evidence"]:
			row["file"] = "/private/files/evidence.pdf"
		saved = rest_save({**doc, "evidence": doc["evidence"]})
		self.assertEqual(provider.submit_application(saved["name"])["status"], "Submitted")

	def test_owner_cannot_approve_through_rest(self):
		name = make_provider(status="Draft")
		frappe.set_user(frappe.db.get_value("Service Provider", name, "user"))
		with self.assertRaises(frappe.ValidationError):
			rest_save({**frappe.get_doc("Service Provider", name).as_dict(), "status": "Approved"})


class TestSupport(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_cases_and_reports_are_private_to_the_user(self):
		user = make_pet_parent(login=True)
		case = support.create_case(
			"Enquiries", "Provider not responding", "Paws & Claws hasn't replied for 2 days."
		)
		self.assertEqual(case["status"], "Open")
		with self.assertRaises(frappe.ValidationError):
			support.create_case("Billing", "Subject", "A long enough message")
		support.report_listing(
			make_provider(), "Misleading information", "The prices shown are not what they charge."
		)
		self.assertEqual(len(support.list_my_cases()), 2)
		self.assertEqual(frappe.db.get_value("Issue", case["name"], "raised_by"), user)
		make_pet_parent(login=True)
		self.assertEqual(support.list_my_cases(), [])

	def test_a_case_page_reads_only_your_own_case_over_rest(self):
		make_pet_parent(login=True)
		case = support.create_case("Enquiries", "Provider not responding", "No reply for two days.")["name"]
		doc = rest_get("Issue", case)
		self.assertEqual((doc["subject"], doc["issue_type"]), ("Provider not responding", "Enquiries"))
		make_pet_parent(login=True)
		with self.assertRaises(frappe.PermissionError):
			rest_get("Issue", case)

	def test_notifies_when_received_and_when_resolved_or_closed(self):
		def notes(case):
			return frappe.get_all(
				"Notification Log",
				filters={"for_user": user, "document_name": case},
				fields=["subject", "link"],
				order_by="creation",
			)

		user = make_pet_parent(login=True)
		case = support.create_case("Enquiries", "Provider not responding", "No reply for two days.")["name"]
		report = support.report_listing(make_provider(), "Other", "The address on the listing is wrong.")[
			"name"
		]
		frappe.set_user("Administrator")
		link = f"/help/cases/{case}"
		self.assertEqual(
			notes(case), [{"subject": f"We've received your support request {case}", "link": link}]
		)
		self.assertEqual(notes(report)[0]["subject"], f"We've received your listing report {report}")
		issue = frappe.get_doc("Issue", case)
		for status in ("On Hold", "Replied", "Resolved", "Closed"):
			issue.status = status
			issue.save()
		self.assertEqual(
			[n["subject"] for n in notes(case)][1:],
			[
				f"Your support request {case} has been resolved",
				f"Your support request {case} has been closed",
			],
		)

	def test_staff_issues_for_unknown_emails_notify_no_one(self):
		frappe.get_doc(
			{"doctype": "Issue", "subject": "Walk-in question", "raised_by": "nobody@example.com"}
		).insert()
		self.assertFalse(frappe.db.exists("Notification Log", {"for_user": "nobody@example.com"}))
