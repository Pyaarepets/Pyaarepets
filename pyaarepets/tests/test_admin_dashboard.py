"""Integration tests for the "PyaarePets Admin" Desk workspace: its sections, counts and System Manager-only access.

Run: bench --site <test-site> run-tests --app pyaarepets --module pyaarepets.tests.test_admin_dashboard
"""

import html
import json

import frappe
from frappe.desk.desktop import Workspace
from frappe.desk.doctype.dashboard_chart.dashboard_chart import get as get_chart_data
from frappe.desk.doctype.number_card.number_card import get_result
from frappe.tests import IntegrationTestCase

from pyaarepets.api import chat, support
from pyaarepets.tests.utils import make_pet, make_pet_parent, make_provider, random_email

WORKSPACE = "PyaarePets Admin"
CHART = "Pets by Type"
SECTIONS = {
	"Pet Parents": ["Pet Parents Signed Up Today", "Total Pet Parents", "Total Pets", CHART],
	"Businesses": [
		"Businesses Joined Today",
		"Businesses Awaiting Review",
		"Businesses Needing More Info",
		"Live Businesses",
		"Suspended Businesses",
		"Total Businesses",
	],
	"Enquiries": ["Enquiries Today", "Enquiries Awaiting Business Reply"],
	"Help & Support": ["Help Queries Today", "Help Queries Pending", "Listing Reports Open"],
	"Safety & Accounts": ["Reported Chats", "Account Deletion Requests", "Deactivated Accounts"],
}


def sections() -> dict[str, list[str]]:
	"""The workspace's headings, each with the cards and charts under it, in page order."""
	found, heading = {}, None
	for block in json.loads(frappe.get_doc("Workspace", WORKSPACE).content):
		data = block["data"]
		if block["type"] == "header":
			heading = html.unescape(frappe.utils.strip_html(data["text"]))
			found[heading] = []
		elif block["type"] in ("number_card", "chart"):
			found[heading].append(data.get("number_card_name") or data.get("chart_name"))
	return found


def can_open(user: str) -> bool:
	frappe.set_user(user)
	return Workspace({"name": WORKSPACE}).is_permitted()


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

	def test_workspace_groups_every_count_into_sections(self):
		self.assertEqual(sections(), SECTIONS)
		cards = [c for names in SECTIONS.values() for c in names if c != CHART]
		self.assertEqual(
			frappe.get_all("Number Card", {"module": "PyaarePets"}, pluck="name", order_by="name"),
			sorted(cards),
		)

	def test_a_line_separates_each_section(self):
		blocks = json.loads(frappe.get_doc("Workspace", WORKSPACE).content)
		before_headings = [blocks[i - 1] for i, b in enumerate(blocks) if b["type"] == "header" and i]
		self.assertEqual(len(before_headings), len(SECTIONS) - 1)
		for block in before_headings:
			self.assertEqual((block["type"], block["data"]["text"]), ("paragraph", "<hr>"))

	def test_the_old_one_grid_dashboard_is_gone(self):
		self.assertFalse(frappe.db.exists("Dashboard", WORKSPACE))

	def test_patch_deletes_the_old_dashboard_on_existing_sites(self):
		from pyaarepets.patches.v0_2 import delete_old_admin_dashboard

		frappe.get_doc({"doctype": "Dashboard", "dashboard_name": WORKSPACE, "module": "PyaarePets"}).insert()
		delete_old_admin_dashboard.execute()
		self.assertFalse(frappe.db.exists("Dashboard", WORKSPACE))
		delete_old_admin_dashboard.execute()  # runs again without error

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

	def test_businesses_by_status(self):
		cards = (
			"Businesses Joined Today",
			"Businesses Awaiting Review",
			"Businesses Needing More Info",
			"Live Businesses",
			"Suspended Businesses",
			"Total Businesses",
		)
		before = {card: count(card) for card in cards}
		for status in ("Draft", "Submitted", "More Info Needed", "Approved", "Suspended", "Rejected"):
			make_provider(status=status)
		self.assertEqual(
			{card: count(card) - before[card] for card in cards},
			dict(zip(cards, (6, 1, 1, 1, 1, 6), strict=True)),
		)

	def test_enquiries_today_and_awaiting_business_reply(self):
		today, waiting = count("Enquiries Today"), count("Enquiries Awaiting Business Reply")
		provider = make_provider()
		parent = make_pet_parent(login=True)
		frappe.get_doc(
			{
				"doctype": "Service Enquiry",
				"service_provider": provider,
				"pet": make_pet(parent),
				"service": "Full groom",
				"message": "Milo needs a full groom.",
			}
		).insert()
		frappe.set_user("Administrator")
		self.assertEqual(count("Enquiries Today"), today + 1)
		self.assertEqual(count("Enquiries Awaiting Business Reply"), waiting + 1)

	def test_help_queries_today_and_pending_while_open_or_on_hold(self):
		today, pending = count("Help Queries Today"), count("Help Queries Pending")
		issue = raise_help_query()
		self.assertEqual(count("Help Queries Today"), today + 1)
		self.assertEqual(count("Help Queries Pending"), pending + 1)
		for status, still_pending in (("On Hold", 1), ("Replied", 0), ("Resolved", 0), ("Closed", 0)):
			with self.subTest(status=status):
				frappe.db.set_value("Issue", issue, "status", status)
				self.assertEqual(count("Help Queries Pending"), pending + still_pending)

	def test_listing_reports_are_counted_apart_from_help_queries(self):
		today, pending, reports = (
			count("Help Queries Today"),
			count("Help Queries Pending"),
			count("Listing Reports Open"),
		)
		provider = make_provider()
		make_pet_parent(login=True)
		report = support.report_listing(provider, "Misleading information", "The prices shown are wrong.")[
			"name"
		]
		frappe.set_user("Administrator")
		self.assertEqual(count("Help Queries Today"), today)
		self.assertEqual(count("Help Queries Pending"), pending)
		self.assertEqual(count("Listing Reports Open"), reports + 1)
		frappe.db.set_value("Issue", report, "status", "Resolved")
		self.assertEqual(count("Listing Reports Open"), reports)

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

	def test_only_system_managers_can_open_the_workspace(self):
		self.assertTrue(can_open(self.make_staff("System Manager")))
		for role in ("Verifier", "Support Team"):
			with self.subTest(role=role):
				self.assertFalse(can_open(self.make_staff(role)))

	def test_other_staff_cannot_read_its_cards_or_chart(self):
		for role in ("Verifier", "Support Team"):
			with self.subTest(role=role):
				frappe.set_user(self.make_staff(role))
				self.assertFalse(frappe.has_permission("Number Card", doc="Help Queries Pending"))
				self.assertFalse(frappe.has_permission("Dashboard Chart", doc=CHART))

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


class TestDeskApp(IntegrationTestCase):
	"""The PyaarePets app on the desk's Apps screen and its sidebar."""

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_app_entry_opens_a_page_in_the_sidebar(self):
		(app,) = frappe.get_hooks("add_to_apps_screen", app_name="pyaarepets")
		self.assertEqual((app["title"], app["route"]), ("PyaarePets", "/desk/pyaarepets/service-provider"))
		self.assertIn(
			"Service Provider", [item.link_to for item in frappe.get_doc("Sidebar", "PyaarePets").items]
		)

	def test_sidebar_groups_every_page(self):
		groups, heading = {}, None
		for item in frappe.get_doc("Sidebar", "PyaarePets").items:
			if item.type == "Section Break":
				heading = item.label
				groups[heading] = []
			else:
				groups.setdefault(heading, []).append(item.label)
				self.assertTrue(frappe.db.exists(item.link_type, item.link_to), item.link_to)
		self.assertEqual(
			groups,
			{
				None: ["Admin"],
				"People": ["Pet Parents", "Pets", "Businesses"],
				"Activity": ["Enquiries", "Chats"],
				"Support": ["Help queries", "Deletion requests"],
				"Setup": ["Breeds", "Services", "Service Categories", "Users"],
			},
		)

	def test_only_staff_see_the_app(self):
		from pyaarepets.permissions import has_app_permission

		for role in ("System Manager", "Verifier", "Support Team"):
			with self.subTest(role=role):
				frappe.set_user(TestAdminDashboardAccess.make_staff(self, role))
				self.assertTrue(has_app_permission())
		for user in (
			make_pet_parent(),
			frappe.db.get_value("Service Provider", make_provider(), "user"),
			"Guest",
		):
			with self.subTest(user=user):
				frappe.set_user(user)
				self.assertFalse(has_app_permission())
