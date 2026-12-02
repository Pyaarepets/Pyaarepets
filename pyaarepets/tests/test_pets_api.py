"""Integration tests for the Pet Parent pets API (pyaarepets.api.pets) and passport API."""

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.api import passport, pets
from pyaarepets.tests.utils import make_pet, make_pet_parent, make_record


class TestPetsApi(IntegrationTestCase):
	def setUp(self):
		self.user = make_pet_parent(login=True)

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_guest_and_non_pet_parent_blocked(self):
		frappe.set_user("Guest")
		with self.assertRaises(frappe.PermissionError):
			pets.list_pets()
		frappe.set_user("Administrator")
		with self.assertRaises(frappe.DoesNotExistError):
			pets.get_home()

	def test_pets_need_privacy_consent_first(self):
		make_pet_parent(login=True, onboarded=False)
		with self.assertRaises(frappe.ValidationError):
			pets.save_pet(pet_name="Milo", species="Dog")

	def test_create_update_and_list_pets(self):
		pet = pets.save_pet(pet_name="Milo", species="Dog", breed="Golden Retriever", status="Archived")
		self.assertEqual((pet["pet_name"], pet["status"]), ("Milo", "Active"))  # status not settable here
		self.assertEqual(pet["completeness"], 12)  # breed only (1 of 8)
		self.assertIn("a microchip ID", pet["missing"])
		pets.save_pet(name=pet["name"], microchip_id="981000000004471", sex="Male")
		self.assertEqual(pets.get_pet(pet["name"])["completeness"], 38)
		self.assertEqual([p["name"] for p in pets.list_pets()], [pet["name"]])

	def test_archive_and_delete(self):
		pet = pets.save_pet(pet_name="Kiwi", species="Bird")["name"]
		pets.set_pet_status(pet, "Archived")
		self.assertEqual(pets.list_pets(), [])
		self.assertEqual(len(pets.list_pets(include_archived=True)), 1)
		pets.delete_pet(pet)
		self.assertFalse(frappe.db.exists("Pet", pet))

	def test_cannot_touch_other_parents_pets(self):
		other_pet = make_pet(make_pet_parent())
		frappe.set_user(self.user)
		for call in (
			lambda: pets.get_pet(other_pet),
			lambda: pets.save_pet(name=other_pet, pet_name="Mine now"),
			lambda: pets.list_records(other_pet),
			lambda: pets.add_record(other_pet, "Vaccination", "Rabies", today()),
			lambda: pets.delete_pet(other_pet),
			lambda: passport.create_passport_link(other_pet, "7d"),
		):
			with self.assertRaises(frappe.PermissionError):
				call()

	def test_record_with_reminder_weight_and_home(self):
		pet = pets.save_pet(pet_name="Milo", species="Dog")["name"]
		pets.add_record(pet, "Weight", "Weight", add_days(today(), -1), weight_kg=29.6)
		record = pets.add_record(
			pet,
			"Vaccination",
			"Rabies",
			add_days(today(), -365),
			next_due_date=add_days(today(), 6),
			remind=True,
		)
		self.assertEqual([r["record_type"] for r in pets.list_records(pet)], ["Weight", "Vaccination"])
		self.assertEqual(len(pets.list_records(pet, "Vaccination")), 1)
		home = pets.get_home()
		self.assertEqual(home["first_name"], "Asha")
		self.assertEqual(home["pets"][0]["weight_kg"], 29.6)
		self.assertEqual(home["due_reminders"][0]["health_record"], record["name"])
		self.assertEqual(home["due_reminders"][0]["title"], "Rabies")

	def test_reminder_lifecycle(self):
		pet = pets.save_pet(pet_name="Milo", species="Dog")["name"]
		reminder = pets.save_reminder("Deworming", today(), pet=pet)
		snoozed = pets.set_reminder_status(reminder["name"], "Snoozed", snooze_days=3)
		self.assertEqual((snoozed["status"], str(snoozed["due_date"])), ("Snoozed", add_days(today(), 3)))
		with self.assertRaises(frappe.ValidationError):
			pets.set_reminder_status(reminder["name"], "Snoozed", snooze_days=5)
		self.assertEqual(pets.set_reminder_status(reminder["name"], "Done")["status"], "Done")
		self.assertEqual([r["name"] for r in pets.list_reminders("Done")], [reminder["name"]])
		pets.delete_reminder(reminder["name"])
		self.assertEqual(pets.list_reminders("Done"), [])

	def test_documents_listed_for_pet_and_records(self):
		pet = pets.save_pet(pet_name="Milo", species="Dog")["name"]
		record = make_record(pet)
		frappe.set_user("Administrator")
		for doctype, name in (("Pet", pet), ("Pet Health Record", record)):
			frappe.get_doc(
				{
					"doctype": "File",
					"file_name": f"{name}.txt",
					"content": b"x",
					"attached_to_doctype": doctype,
					"attached_to_name": name,
					"is_private": 1,
				}
			).insert()
		frappe.set_user(self.user)
		docs = pets.list_documents(pet)
		self.assertEqual(len(docs), 2)
		pets.delete_document(docs[0]["name"])
		self.assertEqual(len(pets.list_documents(pet)), 1)


class TestPassportApi(IntegrationTestCase):
	def setUp(self):
		self.user = make_pet_parent(login=True)
		self.pet = pets.save_pet(pet_name="Milo", species="Dog", breed="Golden Retriever")["name"]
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
		self.assertEqual((view["pet_name"], view["breed"]), ("Milo", "Golden Retriever"))
		self.assertEqual([r["title"] for r in view["records"]], ["Rabies"])
		self.assertNotIn("owner_phone", view)
		self.assertNotIn("microchip_id", view)
		frappe.set_user(self.user)
		self.assertEqual(passport.get_passport(self.pet)["view_count"], 1)

	def test_revoked_unknown_and_malformed_links_look_the_same(self):
		info = passport.create_passport_link(self.pet, "never", share_allergies=1)
		self.assertIsNone(info["expires_on"])
		passport.revoke_passport_link(self.pet)
		self.assertIsNone(passport.get_passport(self.pet))
		frappe.set_user("Guest")
		for token in (self.token(info), "x" * 43, "not a token", ""):
			self.assertEqual(passport.get_public_passport(token), {"available": False})

	def test_replace_link_turns_off_old_one(self):
		old = passport.create_passport_link(self.pet, "24h")
		new = passport.create_passport_link(self.pet, "30d", share_phone=1)
		frappe.set_user("Guest")
		self.assertFalse(passport.get_public_passport(self.token(old))["available"])
		self.assertTrue(passport.get_public_passport(self.token(new))["owner_phone"].startswith("+91"))

	def test_invalid_expiry_rejected(self):
		with self.assertRaises(frappe.ValidationError):
			passport.create_passport_link(self.pet, "1y")
