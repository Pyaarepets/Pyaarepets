"""Business dashboard and report: what is counted, by which date, and only the business's own enquiries."""

from unittest.mock import patch

import frappe
from frappe.client import insert as rest_insert
from frappe.tests import IntegrationTestCase

from pyaarepets.api import provider
from pyaarepets.tests.utils import make_master, make_pet, make_pet_parent, make_provider


class TestBusinessReport(IntegrationTestCase):
	def setUp(self):
		make_master("Breed", "Beagle", species="Dog")
		make_master("Service", "Bath", category="Grooming")
		self.provider = make_provider(
			rates=[{"service": "Full groom", "amount": 450}, {"service": "Bath", "amount": 300}]
		)
		self.user = frappe.db.get_value("Service Provider", self.provider, "user")
		self.parent = make_pet_parent("Riya Shah")
		self.beagle = make_pet(self.parent, pet_name="Simba", breed="Beagle")
		self.cat = make_pet(self.parent, pet_name="Luna", species="Cat", breed=None)

	def tearDown(self):
		frappe.set_user("Administrator")

	def enquiry(
		self, received, status="Submitted", appointment_on=None, pet=None, service="Full groom", to=None
	):
		"""An enquiry sent by the parent, then dated and moved to ``status`` directly."""
		frappe.set_user(self.parent)
		doc = rest_insert(
			{
				"doctype": "Service Enquiry",
				"service_provider": to or self.provider,
				"pet": pet or self.beagle,
				"service": service,
				"message": "Please call me back.",
			}
		)
		frappe.set_user("Administrator")
		frappe.db.set_value(
			"Service Enquiry",
			doc["name"],
			{"creation": received, "status": status, "appointment_on": appointment_on},
			update_modified=False,
		)
		return doc["name"]

	def report(self, from_date, to_date, **filters):
		frappe.set_user(self.user)
		return provider.get_business_report(from_date, to_date, **filters)

	def test_counts_enquiries_by_day_received_and_appointments_by_appointment_day(self):
		self.enquiry("2026-11-30 23:59:00")  # the day before: not counted
		self.enquiry("2026-12-01 00:00:05", "Declined")
		self.enquiry("2026-12-10 09:00:00", "Completed", "2026-12-12 10:00:00", service="Bath")
		self.enquiry("2026-12-20 09:00:00", "No Show", "2026-12-31 23:30:00", pet=self.cat)
		self.enquiry("2026-11-20 09:00:00", "Confirmed", "2026-12-05 11:00:00")  # received earlier
		self.enquiry("2026-12-21 09:00:00", "Confirmed", "2027-01-02 11:00:00")  # appointment later
		self.enquiry("2026-12-22 09:00:00", "Cancelled")
		self.enquiry("2026-12-23 09:00:00", "Appointment Proposed", "2026-12-28 11:00:00")  # not booked

		result = self.report("2026-12-01", "2026-12-31")
		self.assertEqual(
			result["summary"],
			{
				"enquiries": 6,
				"appointments": 3,
				"completed": 1,
				"no_shows": 1,
				"declined": 1,
				"cancelled": 1,
				"converted": 3,
			},
		)
		self.assertEqual(
			result["by_month"],
			[{"month": "2026-12", "enquiries": 6, "appointments": 3, "completed": 1, "no_shows": 1}],
		)
		self.assertEqual(
			result["by_service"],
			[
				{"label": "Full groom", "enquiries": 5, "appointments": 2},
				{"label": "Bath", "enquiries": 1, "appointments": 1},
			],
		)
		self.assertEqual(
			result["by_breed"],
			[
				{"label": "Beagle (Dog)", "enquiries": 5, "appointments": 2},
				{"label": "Not given", "enquiries": 1, "appointments": 1},
			],
		)
		self.assertEqual(len(result["rows"]), 8 - 1)  # received or booked in the period
		self.assertEqual(result["rows"][0]["parent_name"], "Riya Shah")
		self.assertEqual(result["options"]["breed"], ["Beagle", "Not given"])

	def test_one_row_per_month_newest_first(self):
		self.enquiry("2026-10-03 09:00:00")
		self.enquiry("2026-12-03 09:00:00", "Completed", "2026-12-04 09:00:00")
		months = self.report("2026-10-01", "2026-12-31")["by_month"]
		self.assertEqual([m["month"] for m in months], ["2026-12", "2026-11", "2026-10"])
		self.assertEqual([m["enquiries"] for m in months], [1, 0, 1])
		self.assertEqual(months[0]["completed"], 1)

	def test_filters_narrow_every_number_and_row(self):
		self.enquiry("2026-12-02 09:00:00", "Completed", "2026-12-03 09:00:00", service="Bath")
		self.enquiry("2026-12-02 10:00:00", pet=self.cat)
		self.enquiry("2026-12-02 11:00:00", "Declined")
		for filters, enquiries in (
			({"status": "Completed"}, 1),
			({"service": "Bath"}, 1),
			({"species": "Cat"}, 1),
			({"breed": "Beagle"}, 2),
			({"breed": "Not given"}, 1),
			({"breed": "Beagle", "status": "Declined"}, 1),
			({"service": "Training"}, 0),
		):
			with self.subTest(filters=filters):
				result = self.report("2026-12-01", "2026-12-31", **filters)
				self.assertEqual(result["summary"]["enquiries"], enquiries)
				self.assertEqual(len(result["rows"]), enquiries)

	def test_only_the_businesss_own_enquiries(self):
		other = make_provider()
		self.enquiry("2026-12-02 09:00:00", to=other)
		self.enquiry("2026-12-02 09:00:00")
		self.assertEqual(self.report("2026-12-01", "2026-12-31")["summary"]["enquiries"], 1)
		frappe.set_user(self.parent)  # a pet parent has no business: nothing to count
		self.assertEqual(provider.get_business_report("2026-12-01", "2026-12-31")["rows"], [])

	def test_start_after_end_is_refused(self):
		with self.assertRaises(frappe.ValidationError):
			self.report("2026-12-31", "2026-12-01")

	def test_guest_is_refused(self):
		frappe.set_user("Guest")
		with self.assertRaises(frappe.PermissionError):
			provider.get_business_dashboard()

	def test_dashboard(self):
		today_visit = self.enquiry("2026-12-15 10:00:00", "Confirmed", "2026-12-16 23:00:00")
		tomorrow = self.enquiry("2026-12-15 10:00:00", "Confirmed", "2026-12-17 10:00:00")
		self.enquiry("2026-12-15 10:00:00", "Confirmed", "2027-01-16 10:00:00")  # beyond 30 days
		self.enquiry("2026-12-10 10:00:00", "Completed", "2026-12-11 10:00:00")  # past, not upcoming
		self.enquiry("2026-12-01 00:00:01", "Submitted", service="Bath")
		new_today = self.enquiry("2026-12-16 00:00:01")
		old_waiting = self.enquiry("2025-01-01 09:00:00")
		self.enquiry("2026-11-01 10:00:00")
		self.enquiry("2026-11-02 10:00:00", "Completed", "2026-11-30 09:00:00")

		frappe.set_user(self.user)
		with patch("pyaarepets.services.business_report.nowdate", return_value="2026-12-16"):
			result = provider.get_business_dashboard()
		self.assertEqual([r["name"] for r in result["today"]["appointments"]], [today_visit])
		self.assertEqual(result["today"]["new"], 1)
		self.assertEqual(result["today"]["waiting"][0]["name"], old_waiting)  # oldest first
		self.assertIn(new_today, [r["name"] for r in result["today"]["waiting"]])
		self.assertEqual([r["name"] for r in result["upcoming"]], [tomorrow])
		self.assertEqual(
			(result["month"]["enquiries"], result["month"]["appointments"], result["month"]["completed"]),
			(6, 3, 1),
		)
		self.assertEqual((result["last_month"]["enquiries"], result["last_month"]["completed"]), (2, 1))
		self.assertEqual(
			result["top_services"],
			[
				{"label": "Full groom", "enquiries": 5, "appointments": 3},
				{"label": "Bath", "enquiries": 1, "appointments": 0},
			],
		)
