"""Pets through the REST layer (as the logged-in Pet Parent), the home dashboard and the passport API."""

import frappe
from frappe.client import delete as rest_delete
from frappe.client import get_list as rest_list
from frappe.client import insert as rest_insert
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.api import passport, pets
from pyaarepets.tests.utils import (
	make_master,
	make_pet,
	make_pet_parent,
	make_provider,
	make_record,
	random_mobile,
)


class TestPetsRest(IntegrationTestCase):
	def setUp(self):
		self.user = make_pet_parent(login=True)

	def tearDown(self):
		frappe.set_user("Administrator")

	def add_pet(self, **values):
		return rest_insert({"doctype": "Pet", "pet_name": "Milo", "species": "Dog", **values})

	def test_new_pet_belongs_to_the_logged_in_parent(self):
		pet = self.add_pet()
		self.assertEqual(frappe.db.get_value("Pet Parent", pet["pet_parent"], "user"), self.user)
		self.assertEqual([p.name for p in rest_list("Pet")], [pet["name"]])

	def test_cannot_create_or_read_another_parents_pet(self):
		mine = frappe.db.get_value("Pet Parent", {"user": self.user}, "name")
		other_pet = make_pet(make_pet_parent())
		frappe.set_user(make_pet_parent())
		with self.assertRaises(frappe.PermissionError):
			self.add_pet(pet_parent=mine)
		with self.assertRaises(frappe.PermissionError):
			frappe.get_doc("Pet", other_pet).check_permission("read")
		with self.assertRaises(frappe.PermissionError):
			rest_delete("Pet", other_pet)

	def test_breed_must_match_species(self):
		frappe.set_user("Administrator")
		make_master("Breed", "Persian", species="Cat")
		frappe.set_user(self.user)
		with self.assertRaisesRegex(frappe.ValidationError, "not a dog breed"):
			self.add_pet(breed="Persian")

	def test_summary_updates_with_records(self):
		pet = self.add_pet(breed=None, sex="Male")
		self.assertEqual(pet["completeness"], 12)
		rest_insert(
			{
				"doctype": "Pet Health Record",
				"pet": pet["name"],
				"record_type": "Weight",
				"title": "Weight",
				"record_date": today(),
				"weight_kg": 29.6,
			}
		)
		doc = frappe.get_doc("Pet", pet["name"])
		self.assertEqual((doc.completeness, doc.latest_weight_kg), (25, 29.6))
		self.assertIn("a microchip ID", doc.missing_details)

	def test_record_with_reminder(self):
		pet = self.add_pet()["name"]
		record = rest_insert(
			{
				"doctype": "Pet Health Record",
				"pet": pet,
				"record_type": "Vaccination",
				"title": "Rabies",
				"record_date": add_days(today(), -300),
				"next_due_date": add_days(today(), 6),
				"remind_on_due": 1,
			}
		)
		[reminder] = rest_list("Pet Reminder", fields=["title", "due_date", "health_record"])
		self.assertEqual((reminder.title, reminder.health_record), ("Rabies", record["name"]))

	def test_home(self):
		pet = self.add_pet()["name"]
		frappe.get_doc(
			{"doctype": "Pet Reminder", "pet": pet, "title": "Booster", "due_date": add_days(today(), 3)}
		).insert()
		home = pets.get_home()
		self.assertEqual(home["first_name"], "Asha")
		self.assertEqual([p["name"] for p in home["pets"]], [pet])
		self.assertEqual(home["due_reminders"][0]["title"], "Booster")
		self.assertIsNone(home["enquiry_update"])

	def test_delete_pet_with_records(self):
		pet = self.add_pet()["name"]
		make_record(pet)
		frappe.set_user(self.user)
		rest_delete("Pet", pet)
		self.assertFalse(frappe.db.exists("Pet Health Record", {"pet": pet}))

	def test_business_accounts_cannot_add_pets(self):
		frappe.set_user(frappe.db.get_value("Service Provider", make_provider(), "user"))
		with self.assertRaises(frappe.PermissionError):
			self.add_pet()


class TestPassportApi(IntegrationTestCase):
	def setUp(self):
		self.user = make_pet_parent(login=True)
		self.pet = make_pet(self.user, breed=None)
		make_record(self.pet, title="Rabies")
		make_record(self.pet, record_type="Allergy / Condition", title="Chicken allergy")
		frappe.set_user(self.user)

	def tearDown(self):
		frappe.set_user("Administrator")

	def token(self, info):
		return info["url"].rsplit("/", 1)[1]

	def test_public_view_shows_only_chosen_fields(self):
		info = passport.create_passport_link(self.pet, "7d", share_vaccinations=1, share_phone=0)
		self.assertTrue(info["expires_on"])
		self.assertTrue(info["qr_svg"].startswith("<svg"))
		frappe.set_user("Guest")
		view = passport.get_public_passport(self.token(info))
		self.assertTrue(view["available"])
		self.assertEqual([r["title"] for r in view["records"]], ["Rabies"])
		self.assertNotIn("owner_phone", view)
		frappe.set_user(self.user)
		self.assertEqual(passport.get_passport(self.pet)["view_count"], 1)

	def test_revoked_unknown_and_malformed_links_look_the_same(self):
		info = passport.create_passport_link(self.pet, "never", share_allergies=1)
		passport.revoke_passport_link(self.pet)
		self.assertIsNone(passport.get_passport(self.pet))
		frappe.set_user("Guest")
		for token in (self.token(info), "x" * 43, "not a token", ""):
			self.assertEqual(passport.get_public_passport(token), {"available": False})

	def test_replace_link_turns_off_old_one(self):
		# Mobile is optional since sign-up stopped asking for it; this parent has one.
		frappe.db.set_value("Pet Parent", {"user": frappe.session.user}, "mobile_no", random_mobile())
		old = passport.create_passport_link(self.pet, "24h")
		new = passport.create_passport_link(self.pet, "30d", share_phone=1)
		frappe.set_user("Guest")
		self.assertFalse(passport.get_public_passport(self.token(old))["available"])
		self.assertTrue(passport.get_public_passport(self.token(new))["owner_phone"].startswith("+91"))

	def test_invalid_expiry_and_other_parents_pet(self):
		with self.assertRaises(frappe.ValidationError):
			passport.create_passport_link(self.pet, "1y")
		frappe.set_user(make_pet_parent())
		with self.assertRaises(frappe.PermissionError):
			passport.create_passport_link(self.pet, "7d")
