import frappe
from frappe.client import insert as rest_insert
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.api import provider as api
from pyaarepets.services import documents, providers
from pyaarepets.services.guards import system_update
from pyaarepets.tests.utils import make_pet, make_pet_parent, make_provider

ADDRESS = {"area": "Pal", "address": "2 Ring Road", "city": "Surat", "state": "Gujarat", "pincode": "395009"}


class TestOnboardingSecurity(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def make(self, **values):
		doc = frappe.get_doc("Service Provider", make_provider(**values))
		return doc, doc.user

	def expiring(self, days):
		doc, user = self.make()
		row = next(r for r in doc.evidence if r.is_mandatory)
		with system_update():
			row.db_set({"expires_on": add_days(today(), days), "review_status": "Accepted"})
		return doc, user, row

	def test_owner_cannot_read_or_change_another_business(self):
		mine, user = self.make()
		other, _ = self.make()
		frappe.set_user(user)
		self.assertFalse(frappe.has_permission("Service Provider", "read", other.name))
		self.assertFalse(frappe.has_permission("Service Provider", "write", other.name))
		self.assertEqual(frappe.get_list("Service Provider", pluck="name"), [mine.name])

	def test_forged_business_id_returns_no_counts(self):
		_, user = self.make()
		other, _ = self.make()
		frappe.set_user(user)
		data = api.get_business_dashboard(business=other.name)
		self.assertNotIn(other.name, frappe.as_json(data))

	def test_owner_cannot_add_categories_or_subcategories(self):
		_, user = self.make()
		frappe.set_user(user)
		self.assertFalse(frappe.has_permission("Service Category", "create"))
		self.assertFalse(frappe.has_permission("Service Subcategory", "create"))

	def test_suspended_business_cannot_add_branch(self):
		_, user = self.make(status="Suspended")
		frappe.set_user(user)
		with self.assertRaises(frappe.PermissionError):
			api.create_branch(phone="+919825000002", **ADDRESS)

	def test_expiry_is_automatic_and_not_shown_to_parents(self):
		doc, _, row = self.expiring(-1)
		documents.expire_documents()
		self.assertEqual(frappe.db.get_value(row.doctype, row.name, "review_status"), "Expired")
		public = providers.detail(doc.name)
		self.assertIsNone(public["verified_on"])
		text = frappe.as_json(public)
		for private in ("evidence", "expires_on", "Expired"):
			self.assertNotIn(private, text)

	def test_reminder_is_sent_seven_days_before(self):
		_, user, _ = self.expiring(7)
		before = frappe.db.count("Notification Log", {"for_user": user})
		documents.remind_expiring_documents()
		self.assertEqual(frappe.db.count("Notification Log", {"for_user": user}), before + 1)

	def test_suspending_one_business_leaves_the_others_open(self):
		main, user = self.make()
		frappe.set_user(user)
		branch = api.create_branch(phone="+919825000003", **ADDRESS)
		frappe.set_user("Administrator")
		frappe.db.set_value("Service Provider", branch, "status", "Approved")
		frappe.db.set_value("Service Provider", main.name, "status", "Suspended")
		self.assertIsNone(providers.detail(main.name))
		self.assertIsNotNone(providers.detail(branch))

	def test_answers_must_match_an_admin_question(self):
		category = frappe.get_doc("Service Category", "Grooming")
		category.append("questions", {"question": "Tubs available", "answer_type": "Number", "show_to_parents": 1})
		category.save(ignore_permissions=True)
		doc, _ = self.make()
		for bad in ({"question": "Made up", "answer": "1"}, {"question": "Tubs available", "answer": "many"}):
			doc.reload()
			doc.set("answers", [{"category": "Grooming", **bad}])
			with self.assertRaises(frappe.ValidationError):
				doc.save()
		doc.reload()
		doc.set("answers", [{"category": "Grooming", "question": "Tubs available", "answer": "3"}])
		doc.save()
		self.assertEqual(providers.detail(doc.name)["answers"], [{"question": "Tubs available", "answer": "3"}])

	def test_inbox_pages_finished_enquiries_only(self):
		parent = make_pet_parent()
		doc, user = self.make()
		pet = make_pet(parent)
		names = []
		for status in ("Completed", "Declined", "Submitted"):
			frappe.set_user(parent)
			enquiry = rest_insert(
				{"doctype": "Service Enquiry", "service_provider": doc.name, "pet": pet, "message": "Call me."}
			)["name"]
			frappe.set_user("Administrator")
			frappe.db.set_value("Service Enquiry", enquiry, "status", status)
			names.append(enquiry)
		frappe.set_user(user)
		rows = api.list_business_enquiries(closed_limit=1)
		self.assertEqual(sorted(r.status for r in rows), ["Declined", "Submitted"])
		linked = api.list_business_enquiries(closed_limit=1, enquiry=names[0])
		self.assertIn(names[0], [r.name for r in linked])

	def test_hidden_services_quotes_breaks_and_holidays(self):
		doc, _ = self.make()
		doc.rates[0].price_type, doc.rates[0].amount = "Custom quote", 0
		hours = {"day": "Monday", "opens_at": "10:00:00", "closes_at": "18:00:00"}
		doc.set("hours", [{**hours, "break_from": "09:00:00", "break_to": "11:00:00"}])
		with self.assertRaises(frappe.ValidationError):
			doc.save()
		doc.reload()
		doc.rates[0].price_type, doc.rates[0].amount = "Custom quote", 0
		doc.set("hours", [hours])
		doc.hours[0].break_from, doc.hours[0].break_to = "13:00:00", "14:00:00"
		doc.set("holidays", [{"holiday_date": add_days(today(), -1)}, {"holiday_date": add_days(today(), 3)}])
		doc.alt_contact_name = "Private Person"
		doc.save()
		doc.reload()
		public = providers.detail(doc.name)
		self.assertEqual(len(public["holidays"]), 1)
		self.assertNotIn("Private Person", frappe.as_json(public))
		doc.rates[0].is_inactive = 1
		doc.save()
		self.assertEqual(providers.detail(doc.name)["rates"], [])
