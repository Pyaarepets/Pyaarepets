"""Integration tests for Find care, enquiries (both sides), the provider's own API and support."""

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, now_datetime

from pyaarepets.api import care, provider, support
from pyaarepets.tests.utils import make_pet, make_pet_parent, make_provider, make_record


class TestFindCare(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_guests_see_only_approved_providers(self):
		approved = make_provider(area="Vesu")
		pending = make_provider(status="Submitted", area="Vesu")
		frappe.set_user("Guest")
		names = [p["name"] for p in care.search_providers(area="Vesu")["providers"]]
		self.assertIn(approved, names)
		self.assertNotIn(pending, names)
		self.assertIn("Vesu", care.search_providers()["areas"])
		self.assertIn("Grooming", [c["name"] for c in care.list_categories()])
		listing = care.get_provider(approved)
		self.assertEqual((listing["price_from"], listing["price_to"]), (450, 900))
		self.assertNotIn("user", listing)
		with self.assertRaises(frappe.DoesNotExistError):
			care.get_provider(pending)


class TestEnquiries(IntegrationTestCase):
	def setUp(self):
		self.provider = make_provider()
		self.provider_user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent(login=True)
		self.pet = make_pet(self.parent, date_of_birth="2023-01-01")
		make_record(self.pet, title="Rabies")
		frappe.set_user(self.parent)

	def tearDown(self):
		frappe.set_user("Administrator")

	def send(self, **sharing):
		return care.send_enquiry(self.provider, self.pet, "Milo needs a full groom.", "Full groom", **sharing)

	def test_parent_cannot_enquire_for_someone_elses_pet(self):
		other_pet = make_pet(make_pet_parent())
		frappe.set_user(self.parent)
		with self.assertRaises(frappe.PermissionError):
			care.send_enquiry(self.provider, other_pet, "Hello there provider")

	def test_provider_sees_only_what_was_shared(self):
		self.send(share_vaccinations=1)
		frappe.set_user(self.provider_user)
		[enquiry] = provider.list_business_enquiries()
		shared = enquiry["shared"]
		self.assertEqual((shared["pet_name"], shared["parent_name"]), ("Milo", "Asha Patel"))
		self.assertEqual([r["title"] for r in shared["records"]], ["Rabies"])
		self.assertIsNone(shared["phone"])
		self.assertIsNone(shared["date_of_birth"])  # age not shared

	def test_full_appointment_flow_and_internal_note_privacy(self):
		name = self.send(share_age=1)["name"]
		frappe.set_user(self.provider_user)
		provider.update_business_enquiry(name, "reply", reply="We can hand-dry him.")
		provider.set_internal_note(name, "Prefers towel dry")
		provider.update_business_enquiry(name, "propose", appointment_on=str(add_days(now_datetime(), 3)))

		frappe.set_user(self.parent)
		[mine] = care.list_my_enquiries()
		self.assertEqual(
			(mine["status"], mine["provider_name"]), ("Appointment Proposed", "Paws & Claws Grooming")
		)
		self.assertNotIn("internal_note", mine)
		self.assertEqual(care.update_my_enquiry(name, "confirm")["status"], "Confirmed")

		frappe.set_user(self.provider_user)
		self.assertEqual(provider.update_business_enquiry(name, "complete")["status"], "Completed")

	def test_others_cannot_act_on_enquiry(self):
		name = self.send()["name"]
		frappe.set_user(make_pet_parent())
		with self.assertRaises(frappe.PermissionError):
			care.update_my_enquiry(name, "cancel")
		other_provider_user = frappe.db.get_value("Service Provider", make_provider(), "user")
		frappe.set_user(other_provider_user)
		with self.assertRaises(frappe.PermissionError):
			provider.update_business_enquiry(name, "decline")


class TestProviderApplication(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_apply_upload_evidence_and_submit(self):
		user = make_pet_parent(login=True)
		self.assertIsNone(provider.get_my_business())
		business = provider.save_business(
			business_name="Tails Up Pet Spa", category="Grooming", phone="+919825000001", area="Piplod"
		)
		self.assertEqual((business["status"], business["state"]), ("Draft", "Gujarat"))
		self.assertIn("Service Provider", frappe.get_roles(user))
		self.assertEqual(len(business["missing_evidence"]), 4)
		with self.assertRaises(frappe.ValidationError):
			provider.submit_application()

		name = frappe.db.get_value("Service Provider", {"user": user}, "name")
		for item in business["evidence"]:
			file = frappe.get_doc(
				{
					"doctype": "File",
					"file_name": f"{frappe.generate_hash(length=6)}.txt",
					"content": b"evidence",
					"attached_to_doctype": "Service Provider",
					"attached_to_name": name,
					"is_private": 1,
				}
			).insert()
			business = provider.attach_evidence(item["evidence_name"], file.file_url)
		with self.assertRaises(frappe.ValidationError):
			provider.attach_evidence("Owner identity", "/private/files/not-mine.pdf")

		provider.save_services([{"service_name": "Full groom", "price_from": 450, "price_to": 900}])
		provider.save_hours(
			[{"day": "Sunday", "is_closed": 1}, {"day": "Monday", "opens_at": "10:00", "closes_at": "20:00"}]
		)
		business = provider.submit_application()
		self.assertEqual(business["status"], "Submitted")
		self.assertEqual(business["history"][0]["status"], "Submitted")
		with self.assertRaises(frappe.ValidationError):
			provider.save_business(category="Vet clinic")  # locked after submission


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
		listed = make_provider()
		support.report_listing(listed, "Misleading information", "The prices shown are not what they charge.")
		self.assertEqual(len(support.list_my_cases()), 2)
		self.assertEqual(frappe.db.get_value("Issue", case["name"], "raised_by"), user)

		make_pet_parent(login=True)
		self.assertEqual(support.list_my_cases(), [])
