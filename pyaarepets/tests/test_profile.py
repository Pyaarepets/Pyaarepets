"""Integration tests for the logged-in Pet Parent profile API (Frappe 16)."""

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import today
from frappe.utils.password import check_password

from pyaarepets.api import profile
from pyaarepets.services import accounts
from pyaarepets.tests.utils import PASSWORD, make_pet_parent, make_provider, random_email, random_mobile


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
		self.assertNotIn("mobile_no", data)
		self.assertEqual(data["preferred_language"], "en")
		self.assertRegex(data["name"], r"^PP-\d{4}-\d{5}$")
		self.assertTrue(data["has_password"])  # set at sign-up
		self.assertEqual(data["state"], "Gujarat")
		self.assertEqual((data["pets"], data["records"], data["joined"]), (0, 0, today()))
		self.assertNotIn("user", data)

	def test_update_profile(self):
		user = make_pet_parent(login=True)
		data = profile.update_my_profile(
			full_name="Asha R Patel",
			preferred_language="gu",
			address="Adajan",
			city="Surat",
			pincode="395007",
		)
		self.assertEqual(
			(data["full_name"], data["preferred_language"], data["pincode"]),
			("Asha R Patel", "gu", "395007"),
		)
		self.assertEqual(frappe.db.get_value("User", user, ["first_name", "last_name"]), ("Asha", "R Patel"))

	def test_invalid_updates_rejected(self):
		make_pet_parent(login=True)
		for kwargs in (
			{"pincode": "12345"},
			{"full_name": "A"},
			{"preferred_language": "klingon"},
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

	def test_pet_parents_cannot_delete_or_create_for_others(self):
		make_pet_parent(login=True)
		self.assertFalse(frappe.has_permission("Pet Parent", "delete"))
		other = frappe.get_doc(
			{
				"doctype": "Pet Parent",
				"user": "Administrator",
				"full_name": "X Y",
				"email": "x@example.com",
				"mobile_no": random_mobile(),
			}
		)
		with self.assertRaises(frappe.PermissionError):
			other.insert()

	def test_set_password_on_frappe_user(self):
		user = make_pet_parent(login=True)
		with self.assertRaises(frappe.ValidationError):
			profile.set_password("short")
		with self.assertRaises(frappe.ValidationError):
			profile.set_password("Another-Pass-92")  # current password required
		with self.assertRaises(frappe.AuthenticationError):
			profile.set_password("Another-Pass-92", current_password="wrong-password")
		profile.set_password("Another-Pass-92", current_password=PASSWORD)
		check_password(user, "Another-Pass-92")  # stored on the standard User


class TestAccountAndPreferences(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_get_account_for_each_account_type(self):
		user = make_pet_parent(login=True)
		self.assertEqual(
			profile.get_account(),
			{
				"user": user,
				"full_name": "Asha Patel",
				"is_pet_parent": True,
				"is_provider": False,
				"needs_setup": False,
				"business": None,
			},
		)
		provider_user = frappe.db.get_value("Service Provider", make_provider(), "user")
		frappe.set_user(provider_user)
		account = profile.get_account()
		self.assertEqual((account["is_pet_parent"], account["is_provider"]), (False, True))
		self.assertTrue(account["business"])

	def test_notification_preferences(self):
		make_pet_parent(login=True)
		data = profile.update_my_profile(notify_reminders=False)
		self.assertEqual((data["notify_reminders"], data["notify_enquiries"]), (False, True))

	def test_state_defaults_to_gujarat_and_is_validated(self):
		make_pet_parent(login=True)
		self.assertEqual(profile.update_my_profile(state="Maharashtra")["state"], "Maharashtra")
		with self.assertRaises(frappe.ValidationError):
			profile.update_my_profile(state="Atlantis")

	def test_google_sign_up_finishes_with_account_type(self):
		"""A new Google user has no account type yet; complete_setup gives them one, once."""
		for account_type, has_pet_parent in (("Pet Parent", True), ("Service Provider", False)):
			with self.subTest(account_type=account_type):
				frappe.set_user("Administrator")
				user = (
					frappe.get_doc(
						{
							"doctype": "User",
							"email": random_email("g"),
							"first_name": "Gita",
							"user_type": "Website User",
							"send_welcome_email": 0,
						}
					)
					.insert()
					.name
				)
				frappe.set_user(user)
				self.assertTrue(profile.get_account()["needs_setup"])
				account = profile.complete_setup("Gita Shah", account_type)
				self.assertFalse(account["needs_setup"])
				self.assertIn(account_type, frappe.get_roles(user))
				self.assertEqual(bool(frappe.db.exists("Pet Parent", {"user": user})), has_pet_parent)
				with self.assertRaisesRegex(frappe.ValidationError, "already set up"):
					profile.complete_setup("Gita Shah", "Pet Parent")
