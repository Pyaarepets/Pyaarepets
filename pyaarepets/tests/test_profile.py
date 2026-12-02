"""Integration tests for the logged-in Pet Parent profile API (Frappe 16)."""

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils.password import check_password

from pyaarepets.api import profile
from pyaarepets.services import accounts
from pyaarepets.tests.utils import make_pet_parent, random_mobile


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
		user = make_pet_parent(login=True)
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
		user = make_pet_parent(login=True)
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
		make_pet_parent(login=True)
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
		user = make_pet_parent(login=True)
		self.assertRaises(TypeError, profile.update_my_profile, email="other@example.com")
		doc = frappe.get_doc("Pet Parent", {"user": user})
		doc.email = "other@example.com"
		with self.assertRaises(frappe.ValidationError):
			doc.save()

	def test_pet_parents_only_see_their_own_record(self):
		a = make_pet_parent(login=True)
		b = make_pet_parent(login=True)
		frappe.set_user(a)
		self.assertEqual(frappe.get_list("Pet Parent", pluck="user"), [a])
		other = frappe.get_doc("Pet Parent", {"user": b})
		self.assertFalse(other.has_permission("read"))
		with self.assertRaises(frappe.PermissionError):
			other.check_permission("write")

	def test_pet_parents_cannot_create_or_delete(self):
		make_pet_parent(login=True)
		self.assertFalse(frappe.has_permission("Pet Parent", "create"))
		self.assertFalse(frappe.has_permission("Pet Parent", "delete"))

	def test_set_password_on_frappe_user(self):
		user = make_pet_parent(login=True)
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


class TestOnboardingAndPreferences(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_onboarding_requires_both_consents(self):
		make_pet_parent(login=True, onboarded=False)
		self.assertFalse(profile.get_my_profile()["onboarding_complete"])
		for terms, privacy in ((False, True), (True, False)):
			with self.subTest(terms=terms, privacy=privacy), self.assertRaises(frappe.ValidationError):
				profile.complete_onboarding("Riya Shah", "Surat", terms, privacy)
		with self.assertRaises(frappe.ValidationError):
			profile.complete_onboarding("Riya Shah", "Mumbai", True, True)

	def test_onboarding_records_consent(self):
		make_pet_parent(login=True, onboarded=False)
		data = profile.complete_onboarding("Riya Shah", "Surat", True, True, marketing_consent=False)
		self.assertTrue(data["onboarding_complete"])
		self.assertTrue(data["privacy_accepted_on"])
		self.assertEqual(data["full_name"], "Riya Shah")
		self.assertFalse(data["marketing_consent"])
		self.assertIsNone(data["marketing_consent_on"])

	def test_marketing_consent_change_is_time_stamped(self):
		make_pet_parent(login=True)
		on = profile.update_my_profile(marketing_consent=True)
		self.assertTrue(on["marketing_consent"] and on["marketing_consent_on"])
		off = profile.update_my_profile(marketing_consent=False, notify_reminders=False)
		self.assertFalse(off["marketing_consent"] or off["notify_reminders"])
		self.assertTrue(off["notify_enquiries"])

	def test_consent_dates_cannot_be_set_by_the_user(self):
		make_pet_parent(login=True)
		doc = frappe.get_doc("Pet Parent", profile.get_my_profile()["name"])
		doc.privacy_accepted_on = "2026-01-01 00:00:00"
		with self.assertRaises(frappe.ValidationError):
			doc.save()

	def test_sign_out_everywhere(self):
		make_pet_parent(login=True)
		self.assertEqual(profile.sign_out_everywhere(), {"ok": True})

	def test_state_defaults_to_gujarat_and_is_validated(self):
		make_pet_parent(login=True)
		self.assertEqual(profile.get_my_profile()["state"], "Gujarat")
		self.assertEqual(profile.update_my_profile(state="Maharashtra")["state"], "Maharashtra")
		with self.assertRaises(frappe.ValidationError):
			profile.update_my_profile(state="Atlantis")
