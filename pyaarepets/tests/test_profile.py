"""Integration tests for the logged-in Pet Parent profile API (Frappe 16)."""

import frappe
from frappe.tests import IntegrationTestCase
from frappe.utils import today

from pyaarepets.api import profile
from pyaarepets.services import accounts
from pyaarepets.tests.utils import (
	PASSWORD,
	make_pet,
	make_pet_parent,
	make_provider,
	random_email,
	random_mobile,
)
from pyaarepets.utils.phone import normalize_indian_mobile


class TestProfile(IntegrationTestCase):
	def tearDown(self):
		frappe.set_user("Administrator")

	def test_guest_cannot_access(self):
		frappe.set_user("Guest")
		for call in (
			profile.get_my_profile,
			lambda: profile.update_my_profile(full_name="X Y"),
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
		self.assertIsNone(data["mobile_no"])
		self.assertEqual(data["preferred_language"], "en")
		self.assertRegex(data["name"], r"^PP-\d{4}-\d{5}$")
		self.assertNotIn("has_password", data)  # no password card; change it with Forgot password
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

	def test_mobile_can_be_added_and_changed_unverified(self):
		user = make_pet_parent(login=True)
		mobile = random_mobile()
		data = profile.update_my_profile(mobile_no=mobile)
		self.assertEqual(data["mobile_no"], normalize_indian_mobile(mobile))
		self.assertEqual(frappe.db.get_value("Pet Parent", {"user": user}, "mobile_verified"), 0)
		for bad in ("12345", "+44 7911 123456"):
			with self.subTest(bad=bad):
				with self.assertRaises(frappe.ValidationError):
					profile.update_my_profile(mobile_no=bad)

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
				"businesses": [],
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


class TestAccountDeletion(IntegrationTestCase):
	def setUp(self):
		from unittest.mock import patch

		# Frappe emails the confirmation link through the site's outgoing account.
		self.sendmail = patch.object(frappe, "sendmail").start()
		self.addCleanup(patch.stopall)

	def tearDown(self):
		frappe.set_user("Administrator")

	def test_email_failure_is_explained_and_changes_nothing(self):
		user = make_pet_parent(login=True)
		self.sendmail.side_effect = frappe.OutgoingEmailError("Please setup default outgoing Email Account")
		with self.assertRaisesRegex(frappe.ValidationError, "couldn't send the confirmation email"):
			profile.request_account_deletion("DELETE")
		frappe.set_user("Administrator")
		self.assertEqual(frappe.db.get_value("User", user, "enabled"), 1)

	def test_request_deactivates_now_files_one_request_and_notifies_admins(self):
		from unittest.mock import patch

		from pyaarepets.services import notifications

		user = make_pet_parent(login=True)
		with self.assertRaisesRegex(frappe.ValidationError, "Type DELETE"):
			profile.request_account_deletion("delete me")
		with patch.object(notifications, "enqueue_create_notification") as notify:
			self.assertEqual(profile.request_account_deletion(" delete "), {"ok": True})
		self.assertIn(f"{user} asked to delete their account", notify.call_args.args[1]["subject"])
		frappe.set_user("Administrator")
		self.assertEqual(frappe.db.get_value("User", user, "enabled"), 0)
		[request] = frappe.get_all(
			"Personal Data Deletion Request", filters={"email": user}, fields=["name", "status"]
		)
		self.assertEqual(request.status, "Pending Verification")
		self.assertEqual(self.sendmail.call_args.kwargs["recipients"], user)  # Frappe's confirmation link
		accounts.request_deletion(user)  # asking again files no second request
		self.assertEqual(frappe.db.count("Personal Data Deletion Request", {"email": user}), 1)

	def test_staff_and_guests_cannot_use_it(self):
		frappe.set_user("Guest")
		with self.assertRaises(frappe.PermissionError):
			profile.request_account_deletion("DELETE")
		frappe.set_user("Administrator")
		with self.assertRaises(frappe.PermissionError):
			profile.request_account_deletion("DELETE")

	def test_completed_request_deletes_pet_data_and_takes_the_listing_down(self):
		parent = make_pet_parent()
		pet = make_pet(parent)
		provider = make_provider()
		business = frappe.db.get_value("Service Provider", provider, "user")
		for user in (parent, business):
			request = frappe.get_doc("Personal Data Deletion Request", accounts.request_deletion(user))
			request.db_set("status", "Pending Approval")
			request.trigger_data_deletion()  # Desk's "Delete Data" (runs in the background in production)
		self.assertFalse(frappe.db.exists("Pet", pet))
		self.assertFalse(frappe.db.exists("Pet Parent", {"user": parent}))
		listing = frappe.db.get_value(
			"Service Provider", provider, ["status", "accepting_enquiries", "phone"], as_dict=True
		)
		self.assertEqual(
			(listing.status, listing.accepting_enquiries, listing.phone), ("Suspended", 0, "+91 0000000000")
		)  # Frappe redacts by field type
