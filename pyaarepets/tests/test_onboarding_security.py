import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.api import provider as api
from pyaarepets.services import documents, providers
from pyaarepets.services.guards import system_update
from pyaarepets.tests.utils import make_provider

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
