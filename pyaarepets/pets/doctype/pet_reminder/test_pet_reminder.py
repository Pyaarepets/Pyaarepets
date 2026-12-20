# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.services.reminders import send_due_reminders
from pyaarepets.tests.utils import make_pet, make_pet_parent, make_record

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
# Users, Pet Parents and Pets are created by the tests themselves.
IGNORE_TEST_RECORD_DEPENDENCIES = ["User", "Pet Parent", "Pet", "Pet Health Record"]


class IntegrationTestPetReminder(IntegrationTestCase):
	"""
	Integration tests for PetReminder.
	Use this class for testing interactions between multiple components.
	"""

	def make(self, user, **values):
		return frappe.get_doc(
			{
				"doctype": "Pet Reminder",
				"pet": make_pet(user),
				"title": "Rabies booster",
				"due_date": today(),
				**values,
			}
		).insert()

	def test_done_sets_completed_on(self):
		reminder = self.make(make_pet_parent())
		reminder.status = "Done"
		reminder.save()
		self.assertEqual(str(reminder.completed_on), today())
		reminder.status = "Upcoming"
		reminder.save()
		self.assertIsNone(reminder.completed_on)

	def run_job(self, email_problem=None):
		with (
			patch("pyaarepets.services.reminders.outgoing_account_problem", return_value=email_problem),
			patch("frappe.sendmail") as sendmail,
		):
			send_due_reminders()
		return sendmail

	def test_daily_job_notifies_once_per_day(self):
		user = make_pet_parent()
		due = self.make(user, due_date=add_days(today(), 7))
		not_due = self.make(user, due_date=add_days(today(), 5))
		self.run_job()
		sendmail = self.run_job()  # second run the same day sends nothing
		sendmail.assert_not_called()
		self.assertEqual(str(frappe.db.get_value("Pet Reminder", due.name, "last_notified_on")), today())
		self.assertIsNone(frappe.db.get_value("Pet Reminder", not_due.name, "last_notified_on"))
		logs = frappe.get_all("Notification Log", filters={"for_user": user, "document_name": due.name})
		self.assertEqual(len(logs), 1)

	def test_email_has_no_health_details_and_respects_preference(self):
		user = make_pet_parent()
		due = self.make(user)
		email = self.run_job().call_args.kwargs
		self.assertEqual(email["reference_name"], due.name)
		self.assertNotIn("Rabies", email["subject"] + email["message"])

		other = make_pet_parent()
		frappe.db.set_value("Pet Parent", {"user": other}, "notify_reminders", 0)
		self.make(other)
		self.run_job().assert_not_called()

	def test_in_app_still_sent_when_email_is_not_set_up(self):
		user = make_pet_parent()
		due = self.make(user)
		self.run_job(email_problem="No Email Account is set as Default Outgoing.").assert_not_called()
		self.assertTrue(frappe.db.exists("Notification Log", {"for_user": user, "document_name": due.name}))
		self.assertTrue(frappe.db.exists("Error Log", {"method": "PyaarePets reminder emails not sent"}))

	def test_cannot_link_to_another_pets_record(self):
		other_record = make_record(make_pet(make_pet_parent()))
		with self.assertRaises(frappe.ValidationError):
			self.make(make_pet_parent(), health_record=other_record)
