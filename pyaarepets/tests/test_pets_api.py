"""Pets through the REST layer (as the logged-in Pet Parent), the home dashboard and the passport API."""

import frappe
from frappe.client import delete as rest_delete
from frappe.client import get_list as rest_list
from frappe.client import insert as rest_insert
from frappe.tests import IntegrationTestCase
from frappe.utils import add_days, today

from pyaarepets.api import passport, pets
from pyaarepets.services import pet_photos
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
		with self.assertRaisesRegex(frappe.ValidationError, "isn't a dog breed"):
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
		self.assertEqual((doc.completeness, doc.latest_weight_kg, doc.record_count), (25, 29.6, 1))
		self.assertIn("a microchip ID", doc.missing_details)
		record = make_record(pet["name"])
		self.assertEqual(frappe.db.get_value("Pet", pet["name"], "record_count"), 2)
		frappe.delete_doc("Pet Health Record", record)
		self.assertEqual(frappe.db.get_value("Pet", pet["name"], "record_count"), 1)

	def test_record_count_patch_counts_existing_records(self):
		from pyaarepets.pets.doctype.pet.patches import set_record_count

		pet = self.add_pet()["name"]
		make_record(pet)
		make_record(pet)
		frappe.db.set_value("Pet", pet, "record_count", 0)
		set_record_count.execute()
		self.assertEqual(frappe.db.get_value("Pet", pet, "record_count"), 2)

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
		self.assertIsNone(home["due_reminders"][0]["record_type"])
		self.assertIsNone(home["enquiry_update"])

	def test_home_reminder_carries_its_record_type(self):
		pet = self.add_pet()["name"]
		make_record(pet, next_due_date=add_days(today(), 5), remind_on_due=1)
		frappe.set_user(self.user)
		self.assertEqual(pets.get_home()["due_reminders"][0]["record_type"], "Vaccination")

	def test_delete_pet_with_records(self):
		pet = self.add_pet()["name"]
		make_record(pet)
		frappe.set_user(self.user)
		rest_delete("Pet", pet)
		self.assertFalse(frappe.db.exists("Pet Health Record", {"pet": pet}))

	def test_daily_reminders_notify_once_per_day_in_batched_queries(self):
		from unittest.mock import patch

		from pyaarepets.services import reminders

		pet = self.add_pet(pet_name="Bruno")["name"]
		frappe.set_user("Administrator")
		due = [
			frappe.get_doc(
				{
					"doctype": "Pet Reminder",
					"pet": pet,
					"title": "Booster",
					"due_date": add_days(today(), days),
				}
			).insert()
			for days in (7, 1, 0, 3)  # 3 days ahead is not a notification day
		]
		with (
			patch.object(reminders, "notify") as notify,
			patch.object(frappe, "sendmail") as sendmail,
			patch.object(reminders, "outgoing_account_problem", return_value=None),
		):
			reminders.send_due_reminders()
			self.assertEqual(notify.call_count, 3)
			self.assertEqual({c.args[0] for c in notify.call_args_list}, {self.user})
			self.assertIn("Bruno has a reminder due on", notify.call_args_list[0].args[1])
			self.assertEqual(sendmail.call_count, 3)
			reminders.send_due_reminders()  # same day again: nothing new
			self.assertEqual(notify.call_count, 3)
		notified = {
			r.name: r.last_notified_on
			for r in frappe.get_all("Pet Reminder", {"pet": pet}, ["name", "last_notified_on"])
		}
		self.assertEqual([str(notified[r.name] or "") for r in due], [today()] * 3 + [""])

	def test_business_accounts_cannot_add_pets(self):
		frappe.set_user(frappe.db.get_value("Service Provider", make_provider(), "user"))
		with self.assertRaises(frappe.PermissionError):
			self.add_pet()


def _tiny_png(colour=(15, 118, 110)) -> bytes:
	from io import BytesIO

	from PIL import Image

	buffer = BytesIO()
	Image.new("RGB", (2, 2), colour).save(buffer, "PNG")
	return buffer.getvalue()


PNG = _tiny_png()


class TestPetPhotos(IntegrationTestCase):
	def setUp(self):
		self.user = make_pet_parent(login=True)
		self.pet = rest_insert({"doctype": "Pet", "pet_name": "Milo", "species": "Dog"})["name"]

	def tearDown(self):
		frappe.set_user("Administrator")

	def add_photo(self, pet=None, name="milo.png", content=PNG):
		return frappe.get_doc(
			{
				"doctype": "File",
				"file_name": name,
				"content": content if name.endswith(("png", "jpg")) else b"notes",
				"attached_to_doctype": "Pet",
				"attached_to_name": pet or self.pet,
				"is_private": 1,
			}
		).insert()

	def test_only_photos_and_at_most_ten(self):
		with self.assertRaises(frappe.ValidationError):
			self.add_photo(name="notes.txt")
		for i in range(pet_photos.MAX_PHOTOS):
			self.add_photo(name=f"milo-{i}.png")
		with self.assertRaises(frappe.ValidationError):
			self.add_photo(name="one-more.png")
		listed = rest_list("File", filters={"attached_to_doctype": "Pet", "attached_to_name": self.pet})
		self.assertEqual(len(listed), pet_photos.MAX_PHOTOS)

	def test_set_profile_photo_makes_it_public(self):
		photo = self.add_photo()
		url = pets.set_profile_photo(self.pet, photo.name)["photo"]
		self.assertFalse(frappe.db.get_value("File", photo.name, "is_private"))
		self.assertEqual(frappe.db.get_value("Pet", self.pet, "photo"), url)

	def test_profile_photo_with_the_name_of_another_pets_public_photo(self):
		# iPhones upload most photos as image.jpg: another family's profile photo already has the name.
		frappe.set_user(make_pet_parent())
		other_pet = rest_insert({"doctype": "Pet", "pet_name": "Rex", "species": "Dog"})["name"]
		other_url = pets.set_profile_photo(other_pet, self.add_photo(other_pet, "image.png").name)["photo"]
		frappe.set_user(self.user)
		mine = self.add_photo(name=other_url.rsplit("/", 1)[-1], content=_tiny_png((10, 20, 30)))
		self.assertEqual(mine.file_url, f"/private{other_url}")  # same name, other content
		url = pets.set_profile_photo(self.pet, mine.name)["photo"]
		self.assertNotEqual(url, other_url)
		self.assertEqual(frappe.db.get_value("Pet", self.pet, "photo"), url)
		self.assertEqual(frappe.get_doc("File", mine.name).get_content(), _tiny_png((10, 20, 30)))
		self.assertEqual(frappe.get_doc("File", {"file_url": other_url}).get_content(), PNG)

	def test_deleting_the_profile_photo_makes_the_oldest_other_photo_the_profile(self):
		first = self.add_photo(name="first.png", content=_tiny_png((1, 2, 3)))
		second = self.add_photo(name="second.png", content=_tiny_png((4, 5, 6)))
		pets.set_profile_photo(self.pet, second.name)
		rest_delete("File", second.name)
		self.assertEqual(
			frappe.db.get_value("Pet", self.pet, "photo"), frappe.db.get_value("File", first.name, "file_url")
		)
		self.assertFalse(frappe.db.get_value("File", first.name, "is_private"))
		rest_delete("File", first.name)
		self.assertIsNone(frappe.db.get_value("Pet", self.pet, "photo"))

	def test_choosing_a_profile_photo_does_not_add_a_copy(self):
		photos = [self.add_photo(name=f"p{i}.png", content=_tiny_png((i, 9, 9))) for i in range(2)]
		for photo in (*photos, photos[0]):
			pets.set_profile_photo(self.pet, photo.name)
		listed = rest_list("File", filters={"attached_to_doctype": "Pet", "attached_to_name": self.pet})
		self.assertEqual(len(listed), 2)

	def test_patch_removes_copies_and_gives_pets_with_photos_a_profile_photo(self):
		from pyaarepets.pets.doctype.pet.patches import set_missing_profile_photos

		photo = self.add_photo(name="old.png", content=_tiny_png((7, 8, 9)))
		frappe.set_user("Administrator")
		# A copy Frappe attached under older code, whose profile photo was then removed.
		frappe.get_doc({**photo.as_dict(), "name": None, "attached_to_field": "photo"}).insert()
		self.assertIsNone(frappe.db.get_value("Pet", self.pet, "photo"))
		set_missing_profile_photos.execute()
		self.assertEqual(
			frappe.db.get_value("Pet", self.pet, "photo"), frappe.db.get_value("File", photo.name, "file_url")
		)
		self.assertEqual(
			frappe.db.count("File", {"attached_to_doctype": "Pet", "attached_to_name": self.pet}), 1
		)

	def test_cannot_use_another_pets_or_parents_photo(self):
		other_pet = rest_insert({"doctype": "Pet", "pet_name": "Simba", "species": "Cat"})["name"]
		with self.assertRaises(frappe.ValidationError):
			pets.set_profile_photo(self.pet, self.add_photo(pet=other_pet).name)
		frappe.set_user(make_pet_parent())
		with self.assertRaises(frappe.PermissionError):
			pets.set_profile_photo(self.pet, self.add_photo().name)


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

	def test_shared_allergies_show_their_status(self):
		info = passport.create_passport_link(self.pet, "7d", share_allergies=1)
		frappe.set_user("Guest")
		records = passport.get_public_passport(self.token(info))["records"]
		self.assertEqual(
			[(r["title"], r["condition_status"]) for r in records], [("Chicken allergy", "Ongoing")]
		)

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
