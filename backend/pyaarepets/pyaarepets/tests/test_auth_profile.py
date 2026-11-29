"""Integration tests for OTP signup/login and profile APIs.

Run: bench --site <test-site> run-tests --app pyaarepets
SMS sending and session creation are stubbed; Redis cache and the database are real.
"""

import random
from unittest.mock import patch

import frappe
from frappe.tests.utils import FrappeTestCase
from frappe.utils.password import check_password

from pyaarepets.api import auth, profile
from pyaarepets.services import accounts, otp_service


def random_mobile() -> str:
	return "+91" + random.choice("6789") + "".join(random.choices("0123456789", k=9))


class AuthTestCase(FrappeTestCase):
	def setUp(self):
		frappe.set_user("Guest")
		self.sent: list[tuple[str, str]] = []
		self.sessions: list[str] = []
		self._patches = [
			patch("pyaarepets.services.sms.send_otp", side_effect=lambda m, o: self.sent.append((m, o))),
			patch("pyaarepets.services.session.start_session", side_effect=self.sessions.append),
		]
		for p in self._patches:
			p.start()

	def tearDown(self):
		for p in self._patches:
			p.stop()
		frappe.set_user("Administrator")

	# helpers
	def request_otp(self, mobile: str) -> str:
		frappe.cache.delete_value(f"pyaarepets:otp_cooldown:{mobile}")
		auth.send_otp(mobile)
		return self.sent[-1][1]

	def signup(self, mobile=None, account_type="Pet Parent", email=None, full_name="Asha Patel") -> str:
		mobile = mobile or random_mobile()
		otp = self.request_otp(mobile)
		res = auth.verify_otp(mobile, otp)
		self.assertEqual(res["status"], "signup_required")
		res = auth.complete_signup(res["signup_token"], full_name, account_type, email, accept_terms=1)
		self.assertEqual(res["status"], "logged_in")
		return res["user"]


class TestOtp(AuthTestCase):
	def test_invalid_mobile_rejected(self):
		for bad in ["12345", "5123456789", "abc"]:
			with self.assertRaises(frappe.ValidationError):
				auth.send_otp(bad)
		self.assertEqual(self.sent, [])

	def test_otp_is_normalised_and_sent(self):
		mobile = random_mobile()
		res = auth.send_otp(mobile[3:])  # without +91
		self.assertTrue(res["sent"])
		self.assertEqual(res["mobile_no"], mobile)
		self.assertNotIn("otp", res)  # OTP never returned to client
		self.assertEqual(len(self.sent[0][1]), 6)

	def test_otp_not_stored_in_plain_text(self):
		mobile = random_mobile()
		otp = self.request_otp(mobile)
		stored = frappe.cache.get_value(f"pyaarepets:otp:{mobile}", expires=True)
		self.assertTrue(stored)
		self.assertNotEqual(stored, otp)

	def test_wrong_then_right_and_single_use(self):
		mobile = random_mobile()
		otp = self.request_otp(mobile)
		wrong = "000000" if otp != "000000" else "111111"
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(mobile, wrong)
		self.assertEqual(auth.verify_otp(mobile, otp)["status"], "signup_required")
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(mobile, otp)  # already used

	def test_max_attempts_invalidates_otp(self):
		mobile = random_mobile()
		otp = self.request_otp(mobile)
		wrong = "000000" if otp != "000000" else "111111"
		for _ in range(otp_service.MAX_VERIFY_ATTEMPTS):
			with self.assertRaises(frappe.AuthenticationError):
				auth.verify_otp(mobile, wrong)
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(mobile, otp)  # locked out even with the right code

	def test_resend_cooldown(self):
		mobile = random_mobile()
		auth.send_otp(mobile)
		with self.assertRaises(frappe.RateLimitExceededError):
			auth.send_otp(mobile)

	def test_hourly_send_limit(self):
		mobile = random_mobile()
		for _ in range(otp_service.MAX_SENDS_PER_HOUR):
			self.request_otp(mobile)
		with self.assertRaises(frappe.RateLimitExceededError):
			self.request_otp(mobile)


class TestSignupAndLogin(AuthTestCase):
	def test_signup_creates_website_user_with_role_and_profile(self):
		mobile = random_mobile()
		user = self.signup(mobile, account_type="Service Provider", full_name="  Ravi   Shah ")
		self.assertEqual(self.sessions, [user])
		self.assertTrue(accounts.is_placeholder_email(user))

		u = frappe.get_doc("User", user)
		self.assertEqual(u.user_type, "Website User")
		self.assertEqual(u.mobile_no, mobile)
		self.assertIn("Service Provider", frappe.get_roles(user))
		self.assertNotIn("System Manager", frappe.get_roles(user))
		self.assertEqual(u.first_name, "Ravi")

		p = frappe.get_doc("PyaarePets Profile", {"user": user})
		self.assertEqual(p.full_name, "Ravi Shah")
		self.assertEqual(p.mobile_no, mobile)
		self.assertEqual(p.city, "Surat")
		self.assertTrue(p.accepted_terms_on)

	def test_signup_with_email_uses_it_as_login(self):
		email = f"asha.{frappe.generate_hash(length=6)}@example.com"
		user = self.signup(email=email.upper())
		self.assertEqual(user, email)

	def test_existing_user_logs_in_with_otp(self):
		mobile = random_mobile()
		user = self.signup(mobile)
		frappe.set_user("Guest")
		otp = self.request_otp(mobile)
		res = auth.verify_otp(mobile, otp)
		self.assertEqual(res, {"status": "logged_in", "user": user})
		self.assertEqual(self.sessions[-1], user)

	def test_signup_requires_terms_and_valid_ticket(self):
		with self.assertRaises(frappe.ValidationError):
			auth.complete_signup("x" * 43, "Asha", "Pet Parent", accept_terms=0)
		with self.assertRaises(frappe.AuthenticationError):
			auth.complete_signup("x" * 43, "Asha", "Pet Parent", accept_terms=1)

	def test_signup_ticket_single_use(self):
		mobile = random_mobile()
		res = auth.verify_otp(mobile, self.request_otp(mobile))
		auth.complete_signup(res["signup_token"], "Asha Patel", "Pet Parent", accept_terms=1)
		with self.assertRaises(frappe.AuthenticationError):
			auth.complete_signup(res["signup_token"], "Other", "Pet Parent", accept_terms=1)

	def test_signup_validation(self):
		mobile = random_mobile()
		token = auth.verify_otp(mobile, self.request_otp(mobile))["signup_token"]
		for name, acct, email in [
			("A", "Pet Parent", None),
			("Asha", "Admin", None),
			("Asha", "Pet Parent", "not-an-email"),
		]:
			with self.subTest(name=name, acct=acct, email=email):
				with self.assertRaises(frappe.ValidationError):
					auth.complete_signup(token, name, acct, email, accept_terms=1)
		# ticket still usable after a failed attempt
		self.assertEqual(
			auth.complete_signup(token, "Asha", "Pet Parent", accept_terms=1)["status"], "logged_in"
		)

	def test_duplicate_email_rejected(self):
		email = f"dup.{frappe.generate_hash(length=6)}@example.com"
		self.signup(email=email)
		frappe.set_user("Guest")
		with self.assertRaises(frappe.ValidationError):
			self.signup(email=email)

	def test_staff_user_mobile_cannot_use_otp(self):
		mobile = random_mobile()
		frappe.set_user("Administrator")
		staff = frappe.get_doc(
			{
				"doctype": "User",
				"email": f"staff.{frappe.generate_hash(length=6)}@example.com",
				"first_name": "Staff",
				"mobile_no": mobile,
				"send_welcome_email": 0,
				"roles": [{"role": "System Manager"}],
			}
		).insert()
		frappe.set_user("Guest")
		res = auth.verify_otp(mobile, self.request_otp(mobile))
		self.assertEqual(res["status"], "signup_required")  # never logs into the staff account
		with self.assertRaises(frappe.ValidationError):
			auth.complete_signup(res["signup_token"], "Imposter", "Pet Parent", accept_terms=1)
		self.assertNotIn(staff.name, self.sessions)

	def test_disabled_user_blocked(self):
		mobile = random_mobile()
		user = self.signup(mobile)
		frappe.db.set_value("User", user, "enabled", 0)
		frappe.set_user("Guest")
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(mobile, self.request_otp(mobile))

	def test_safe_redirect(self):
		self.assertEqual(auth._safe_redirect("/profile?x=1"), "/profile?x=1")
		for bad in [None, "", "https://evil.example", "//evil.example", "/\\evil", "profile"]:
			self.assertEqual(auth._safe_redirect(bad), "/profile")

	def test_social_providers_empty_without_config(self):
		self.assertIsInstance(auth.get_social_login_providers("/profile"), list)


class TestProfile(AuthTestCase):
	def test_guest_cannot_access(self):
		with self.assertRaises(frappe.PermissionError):
			profile.get_my_profile()
		with self.assertRaises(frappe.PermissionError):
			profile.update_my_profile(full_name="X Y")

	def test_get_and_update_profile(self):
		user = self.signup(full_name="Asha Patel")
		frappe.set_user(user)
		data = profile.get_my_profile()
		self.assertEqual(data["full_name"], "Asha Patel")
		self.assertEqual(data["account_type"], "Pet Parent")
		self.assertEqual(data["login_methods"], {"mobile_otp": True, "email_password": False, "google": False})
		self.assertNotIn("user", data)

		data = profile.update_my_profile(
			full_name="Asha R Patel", city="Surat", pincode="395007", address="Adajan", preferred_language="Gujarati"
		)
		self.assertEqual(data["pincode"], "395007")
		self.assertEqual(data["preferred_language"], "Gujarati")
		self.assertEqual(frappe.db.get_value("User", user, "first_name"), "Asha")
		self.assertEqual(frappe.db.get_value("User", user, "last_name"), "R Patel")

	def test_invalid_updates_rejected(self):
		user = self.signup()
		frappe.set_user(user)
		with self.assertRaises(frappe.ValidationError):
			profile.update_my_profile(pincode="12345")
		with self.assertRaises(frappe.ValidationError):
			profile.update_my_profile(full_name="A")
		with self.assertRaises(frappe.ValidationError):
			profile.update_my_profile(preferred_language="Klingon")

	def test_identity_fields_immutable_via_document_api(self):
		user = self.signup()
		frappe.set_user(user)
		doc = frappe.get_doc("PyaarePets Profile", {"user": user})
		for field, value in [("mobile_no", random_mobile()), ("account_type", "Service Provider")]:
			doc.reload()
			doc.set(field, value)
			with self.assertRaises(frappe.ValidationError):
				doc.save()

	def test_users_only_see_own_profile(self):
		a = self.signup()
		frappe.set_user("Guest")
		b = self.signup()
		frappe.set_user(a)
		names = frappe.get_list("PyaarePets Profile", pluck="user")
		self.assertEqual(names, [a])
		other = frappe.get_doc("PyaarePets Profile", {"user": b})
		self.assertFalse(other.has_permission("read"))
		with self.assertRaises(frappe.PermissionError):
			other.check_permission("write")

	def test_end_users_cannot_create_profiles(self):
		user = self.signup()
		frappe.set_user(user)
		self.assertFalse(frappe.has_permission("PyaarePets Profile", "create"))

	def test_add_email_enables_email_and_google_login(self):
		mobile = random_mobile()
		user = self.signup(mobile)
		frappe.set_user(user)
		email = f"asha.{frappe.generate_hash(length=6)}@example.com"
		data = profile.update_my_profile(email=email)
		self.assertEqual(data["email"], email)
		self.assertTrue(data["login_methods"]["google"])
		self.assertFalse(frappe.db.exists("User", user))
		self.assertTrue(frappe.db.exists("User", email))
		self.assertEqual(frappe.db.get_value("PyaarePets Profile", {"mobile_no": mobile}, "user"), email)
		self.assertEqual(self.sessions[-1], email)

		# OTP login now resolves to the renamed user
		frappe.set_user("Guest")
		self.assertEqual(auth.verify_otp(mobile, self.request_otp(mobile))["user"], email)

	def test_set_password_flow(self):
		user = self.signup()
		frappe.set_user(user)
		with self.assertRaises(frappe.ValidationError):
			profile.set_password("longenough1")  # needs an email first

		email = f"pw.{frappe.generate_hash(length=6)}@example.com"
		profile.update_my_profile(email=email)
		frappe.set_user(email)
		with self.assertRaises(frappe.ValidationError):
			profile.set_password("short")
		profile.set_password("Pyaare-Test-Pass-91")
		check_password(email, "Pyaare-Test-Pass-91")
		self.assertTrue(profile.get_my_profile()["login_methods"]["email_password"])

		with self.assertRaises(frappe.ValidationError):
			profile.set_password("Another-Pass-92")  # current password required now
		with self.assertRaises(frappe.AuthenticationError):
			profile.set_password("Another-Pass-92", current_password="wrong-password")
		profile.set_password("Another-Pass-92", current_password="Pyaare-Test-Pass-91")
		check_password(email, "Another-Pass-92")

	def test_email_taken_by_other_user(self):
		taken = f"taken.{frappe.generate_hash(length=6)}@example.com"
		self.signup(email=taken)
		frappe.set_user("Guest")
		user = self.signup()
		frappe.set_user(user)
		with self.assertRaises(frappe.ValidationError):
			profile.update_my_profile(email=taken)
