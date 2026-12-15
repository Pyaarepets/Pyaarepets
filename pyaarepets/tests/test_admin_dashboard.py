"""Integration tests for the "PyaarePets Admin" Desk dashboard: its counts and System Manager-only access.

Run: bench --site <test-site> run-tests --app pyaarepets --module pyaarepets.tests.test_admin_dashboard
"""

import frappe
from frappe.desk.doctype.dashboard.dashboard import get_permitted_cards, get_permitted_charts
from frappe.desk.doctype.dashboard_chart.dashboard_chart import get as get_chart_data
from frappe.desk.doctype.number_card.number_card import get_result
from frappe.tests import IntegrationTestCase

from pyaarepets.api import chat, support
from pyaarepets.tests.utils import make_pet, make_pet_parent, make_provider, random_email

DASHBOARD = "PyaarePets Admin"
CHART = "Pets by Type"


def count(card: str) -> int:
	doc = frappe.get_doc("Number Card", card)
	return get_result(doc.as_dict(), doc.filters_json)


def raise_help_query() -> str:
	make_pet_parent(login=True)
	name = support.create_case("Pet Records", "Cannot add a record", "The save button does nothing.")["name"]
	frappe.set_user("Administrator")
	return name


class TestAdminDashboardCounts(IntegrationTestCase):
	def setUp(self):
		frappe.set_user("Administrator")

	def test_dashboard_shows_every_card_and_the_chart(self):
		self.assertEqual(
			[row.card for row in get_permitted_cards(DASHBOARD)],
			[
				"Pet Parents Signed Up Today",
				"Total Pet Parents",
				"Total Pets",
				"Businesses Joined Today",
				"Businesses Awaiting Review",
				"Total Businesses",
				"Help Queries Today",
				"Help Queries Pending",
				"Reported Chats",
				"Account Deletion Requests",
				"Deactivated Accounts",
			],
		)
		self.assertEqual([row.chart for row in get_permitted_charts(DASHBOARD)], [CHART])

	def test_pet_parent_sign_ups_today_and_total(self):
		today, total = count("Pet Parents Signed Up Today"), count("Total Pet Parents")
		make_pet_parent()
		self.assertEqual(count("Pet Parents Signed Up Today"), today + 1)
		self.assertEqual(count("Total Pet Parents"), total + 1)

	def test_sign_ups_before_today_are_not_counted_as_today(self):
		user = make_pet_parent()
		today = count("Pet Parents Signed Up Today")
		frappe.db.set_value(
			"Pet Parent", {"user": user}, "creation", frappe.utils.add_days(frappe.utils.now(), -1)
		)
		self.assertEqual(count("Pet Parents Signed Up Today"), today - 1)

	def test_total_pets_and_pets_by_type(self):
		def by_type():
			data = get_chart_data(chart_name=CHART, refresh=1)  # None while there are no pets
			if not data:
				return {}
			return dict(zip(data["labels"], data["datasets"][0]["values"], strict=True))

		total, before = count("Total Pets"), by_type()
		user = make_pet_parent()
		make_pet(user, species="Dog")
		make_pet(user, species="Cat", pet_name="Luna")
		after = by_type()
		self.assertEqual(count("Total Pets"), total + 2)
		self.assertEqual(after["Dog"], before.get("Dog", 0) + 1)
		self.assertEqual(after["Cat"], before.get("Cat", 0) + 1)

	def test_businesses_today_awaiting_review_and_total(self):
		today, waiting, total = (
			count("Businesses Joined Today"),
			count("Businesses Awaiting Review"),
			count("Total Businesses"),
		)
		make_provider(status="Submitted")
		make_provider(status="Approved")
		self.assertEqual(count("Businesses Joined Today"), today + 2)
		self.assertEqual(count("Businesses Awaiting Review"), waiting + 1)
		self.assertEqual(count("Total Businesses"), total + 2)

	def test_help_queries_today_and_pending_until_replied(self):
		today, pending = count("Help Queries Today"), count("Help Queries Pending")
		issue = raise_help_query()
		self.assertEqual(count("Help Queries Today"), today + 1)
		self.assertEqual(count("Help Queries Pending"), pending + 1)
		frappe.db.set_value("Issue", issue, "status", "Replied")
		self.assertEqual(count("Help Queries Pending"), pending)

	def test_reported_chats_count_until_an_admin_unblocks(self):
		reported = count("Reported Chats")
		provider = make_provider()
		make_pet_parent(login=True)
		chat_name = chat.start_chat(provider)
		chat.report_chat(chat_name, "Spam")
		frappe.set_user("Administrator")
		self.assertEqual(count("Reported Chats"), reported + 1)
		frappe.db.set_value("Chat", chat_name, "blocked", 0)
		self.assertEqual(count("Reported Chats"), reported)

	def test_account_deletion_requests_and_deactivated_accounts(self):
		from unittest.mock import patch

		from pyaarepets.services import accounts

		requests, deactivated = count("Account Deletion Requests"), count("Deactivated Accounts")
		with patch.object(frappe, "sendmail"):
			accounts.request_deletion(make_pet_parent())
		frappe.set_user("Administrator")
		self.assertEqual(count("Account Deletion Requests"), requests + 1)
		self.assertEqual(count("Deactivated Accounts"), deactivated + 1)


class TestAdminDashboardAccess(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def make_staff(self, role: str) -> str:
		frappe.set_user("Administrator")
		user = frappe.get_doc(
			{
				"doctype": "User",
				"email": random_email("staff"),
				"first_name": "Staff",
				"roles": [{"role": role}],
			}
		).insert()
		return user.name

	def test_system_manager_can_open_the_dashboard(self):
		frappe.set_user(self.make_staff("System Manager"))
		self.assertTrue(frappe.has_permission("Dashboard", doc=DASHBOARD))
		self.assertEqual(len(get_permitted_cards(DASHBOARD)), 11)
		self.assertEqual(len(get_permitted_charts(DASHBOARD)), 1)

	def test_other_staff_cannot_open_the_dashboard_or_its_cards(self):
		for role in ("Verifier", "Support Team"):
			with self.subTest(role=role):
				frappe.set_user(self.make_staff(role))
				self.assertFalse(frappe.has_permission("Dashboard", doc=DASHBOARD))
				self.assertEqual(get_permitted_cards(DASHBOARD), [])
				self.assertEqual(get_permitted_charts(DASHBOARD), [])

	def test_other_apps_dashboards_are_left_to_frappe(self):
		other = frappe.get_all(
			"Dashboard",
			filters={"module": ["not in", frappe.get_module_list("pyaarepets")]},
			pluck="name",
			limit=1,
		)
		frappe.set_user(self.make_staff("Support Team"))
		for name in other:
			self.assertTrue(frappe.has_permission("Dashboard", doc=name))
