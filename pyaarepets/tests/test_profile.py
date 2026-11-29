"""Integration tests for the logged-in Pet Parent profile API (Frappe 16)."""

import random

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils.password import check_password

from pyaarepets.api import profile
from pyaarepets.services import accounts


def random_mobile() -> str:
	return "+91" + random.choice("6789") + "".join(random.choices("0123456789", k=9))


def make_pet_parent(full_name="Asha Patel") -> str:
	frappe.set_user("Administrator")
	user = accounts.create_pet_parent(
		f"pp.{frappe.generate_hash(length=8)}@example.com", full_name, random_mobile()
	)
	frappe.set_user(user)
	return user


class TestProfile(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_guest_cannot_access(self):
		frappe.set_user("Guest")
		for call in (
			profile.get_my_profile,
			lambda: profile.update_my_profile(full_name="X Y"),
			lambda: profile.set_password("long-enough-1"),
		):
			with self.assertRaises(frappe.PermissionError):
				call()

	def test_non_pet_parent_user_gets_clear_error(self):
		frappe.set_user("Administrator")
		with self.assertRaises(frappe.DoesNotExistError):
			profile.get_my_profile()

	def test_get_profile(self):
		user = make_pet_parent()
		data = profile.get_my_profile()
		self.assertEqual(data["full_name"], "Asha Patel")
		self.assertEqual(data["email"], user)
		self.assertTrue(data["email_verified"])
		self.assertFalse(data["mobile_verified"])
		self.assertEqual(data["preferred_language"], "en")
		self.assertRegex(data["name"], r"^PP-\d{4}-\d{5}$")
		self.assertEqual(
			data["login_methods"],
			{"email_otp": True, "email_password": False, "google": True, "mobile_otp": False},
		)
		self.assertNotIn("user", data)

	def test_update_profile(self):
		user = make_pet_parent()
		mobile = random_mobile()
		data = profile.update_my_profile(
			full_name="Asha R Patel",
			mobile_no=mobile[3:],
			preferred_language="gu",
			address="Adajan",
			city="Surat",
			pincode="395007",
		)
		self.assertEqual(
			(data["full_name"], data["mobile_no"], data["preferred_language"], data["pincode"]),
			("Asha R Patel", mobile, "gu", "395007"),
		)
		self.assertFalse(data["mobile_verified"])
		self.assertEqual(frappe.db.get_value("User", user, ["first_name", "last_name"]), ("Asha", "R Patel"))

	def test_invalid_updates_rejected(self):
		make_pet_parent()
		for kwargs in (
			{"pincode": "12345"},
			{"full_name": "A"},
			{"preferred_language": "klingon"},
			{"mobile_no": "123"},
		):
			with self.subTest(**kwargs):
				with self.assertRaises(frappe.ValidationError):
					profile.update_my_profile(**kwargs)

	def test_email_cannot_be_changed_via_api(self):
		user = make_pet_parent()
		self.assertRaises(TypeError, profile.update_my_profile, email="other@example.com")
		doc = frappe.get_doc("Pet Parent", {"user": user})
		doc.email = "other@example.com"
		with self.assertRaises(frappe.ValidationError):
			doc.save()

	def test_pet_parents_only_see_their_own_record(self):
		a = make_pet_parent()
		b = make_pet_parent()
		frappe.set_user(a)
		self.assertEqual(frappe.get_list("Pet Parent", pluck="user"), [a])
		other = frappe.get_doc("Pet Parent", {"user": b})
		self.assertFalse(other.has_permission("read"))
		with self.assertRaises(frappe.PermissionError):
			other.check_permission("write")

	def test_pet_parents_cannot_create_or_delete(self):
		make_pet_parent()
		self.assertFalse(frappe.has_permission("Pet Parent", "create"))
		self.assertFalse(frappe.has_permission("Pet Parent", "delete"))

	def test_set_password_on_frappe_user(self):
		user = make_pet_parent()
		with self.assertRaises(frappe.ValidationError):
			profile.set_password("short")
		profile.set_password("Pyaare-Test-Pass-91")
		check_password(user, "Pyaare-Test-Pass-91")  # stored on the standard User
		self.assertTrue(profile.get_my_profile()["login_methods"]["email_password"])

		with self.assertRaises(frappe.ValidationError):
			profile.set_password("Another-Pass-92")  # current password required now
		with self.assertRaises(frappe.AuthenticationError):
			profile.set_password("Another-Pass-92", current_password="wrong-password")
		profile.set_password("Another-Pass-92", current_password="Pyaare-Test-Pass-91")
		check_password(user, "Another-Pass-92")
