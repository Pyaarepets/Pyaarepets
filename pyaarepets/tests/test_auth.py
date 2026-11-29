"""Integration tests for Pet Parent email-OTP signup and login (Frappe 16).

Run: bench --site <test-site> run-tests --app pyaarepets
Email delivery and session creation are stubbed; Redis cache and the database are real.
"""

import random
from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase

from pyaarepets.api import auth
from pyaarepets.services import otp_service


def random_mobile() -> str:
	return "+91" + random.choice("6789") + "".join(random.choices("0123456789", k=9))


def random_email(prefix="pp") -> str:
	return f"{prefix}.{frappe.generate_hash(length=8)}@example.com"


class AuthTestCase(IntegrationTestCase):
	def setUp(self):
		frappe.set_user("Guest")
		self.sent: list[tuple[str, str, str]] = []
		self.sessions: list[str] = []
		self._patches = [
			patch(
				"pyaarepets.services.otp_email.send_otp_email",
				side_effect=lambda e, o, p: self.sent.append((e, o, p)),
			),
			patch("pyaarepets.services.session.start_session", side_effect=self.sessions.append),
		]
		for p in self._patches:
			p.start()

	def tearDown(self):
		for p in self._patches:
			p.stop()
		frappe.set_user("Administrator")

	def request_otp(self, email: str, purpose: str) -> str:
		frappe.cache.delete_value(f"pyaarepets:otp_cooldown:{email}")
		auth.send_otp(email, purpose)
		return self.sent[-1][1]

	def signup(self, email=None, mobile=None, full_name="Asha Patel") -> str:
		email = email or random_email()
		res = auth.verify_otp(email, self.request_otp(email, "signup"))
		self.assertEqual(res["status"], "signup_required")
		res = auth.complete_signup(res["signup_token"], full_name, mobile or random_mobile(), accept_terms=1)
		self.assertEqual(res["status"], "logged_in")
		frappe.set_user("Guest")
		return res["user"]


class TestSendOtp(AuthTestCase):
	def test_invalid_email_rejected(self):
		for bad in ["", "nope", "a@b", None]:
			with self.assertRaises(frappe.ValidationError):
				auth.send_otp(bad, "signup")
		self.assertEqual(self.sent, [])

	def test_invalid_purpose_rejected(self):
		with self.assertRaises(frappe.ValidationError):
			auth.send_otp(random_email(), "reset")

	def test_signup_code_is_emailed_and_never_returned(self):
		email = random_email()
		res = auth.send_otp(email.upper(), "signup")
		self.assertTrue(res["sent"])
		self.assertEqual(res["email"], email)  # normalised
		self.assertNotIn("otp", res)
		sent_to, otp, purpose = self.sent[0]
		self.assertEqual((sent_to, purpose), (email, "signup"))
		self.assertRegex(otp, r"^\d{6}$")

	def test_otp_not_stored_in_plain_text(self):
		email = random_email()
		otp = self.request_otp(email, "signup")
		stored = frappe.cache.get_value(f"pyaarepets:otp:{email}", expires=True)
		self.assertNotIn(otp, str(stored))

	def test_signup_rejected_for_existing_email(self):
		email = self.signup()
		with self.assertRaises(frappe.ValidationError):
			auth.send_otp(email, "signup")

	def test_login_rejected_for_unknown_email(self):
		with self.assertRaises(frappe.DoesNotExistError):
			auth.send_otp(random_email(), "login")

	def test_login_rejected_for_staff_user_without_pet_parent(self):
		frappe.set_user("Administrator")
		staff = frappe.get_doc(
			{
				"doctype": "User",
				"email": random_email("staff"),
				"first_name": "Staff",
				"send_welcome_email": 0,
				"roles": [{"role": "System Manager"}],
			}
		).insert()
		frappe.set_user("Guest")
		with self.assertRaises(frappe.DoesNotExistError):
			auth.send_otp(staff.name, "login")

	def test_resend_cooldown(self):
		email = random_email()
		auth.send_otp(email, "signup")
		with self.assertRaises(frappe.RateLimitExceededError):
			auth.send_otp(email, "signup")

	def test_hourly_send_limit(self):
		email = random_email()
		for _ in range(otp_service.MAX_SENDS_PER_HOUR):
			self.request_otp(email, "signup")
		with self.assertRaises(frappe.RateLimitExceededError):
			self.request_otp(email, "signup")


class TestVerifyOtp(AuthTestCase):
	def test_wrong_then_right_and_single_use(self):
		email = random_email()
		otp = self.request_otp(email, "signup")
		wrong = "000000" if otp != "000000" else "111111"
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(email, wrong)
		self.assertEqual(auth.verify_otp(email, otp)["status"], "signup_required")
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(email, otp)

	def test_max_attempts_invalidates_otp(self):
		email = random_email()
		otp = self.request_otp(email, "signup")
		wrong = "000000" if otp != "000000" else "111111"
		for _ in range(otp_service.MAX_VERIFY_ATTEMPTS):
			with self.assertRaises(frappe.AuthenticationError):
				auth.verify_otp(email, wrong)
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(email, otp)

	def test_code_bound_to_purpose(self):
		"""A signup code cannot be replayed as a login code (purpose is part of the hash)."""
		email = random_email()
		otp = self.request_otp(email, "signup")
		state = frappe.cache.get_value(f"pyaarepets:otp:{email}", expires=True)
		state["purpose"] = "login"
		frappe.cache.set_value(f"pyaarepets:otp:{email}", state, expires_in_sec=60)
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(email, otp)

	def test_existing_pet_parent_logs_in_with_email_otp(self):
		email = self.signup()
		res = auth.verify_otp(email, self.request_otp(email, "login"))
		self.assertEqual(res, {"status": "logged_in", "user": email})
		self.assertEqual(self.sessions[-1], email)

	def test_disabled_user_blocked(self):
		email = self.signup()
		frappe.db.set_value("User", email, "enabled", 0)
		with self.assertRaises(frappe.AuthenticationError):
			auth.send_otp(email, "login")


class TestCompleteSignup(AuthTestCase):
	def test_creates_website_user_and_pet_parent(self):
		email, mobile = random_email(), random_mobile()
		user = self.signup(email, mobile, full_name="  Ravi   Shah ")
		self.assertEqual(user, email)
		self.assertEqual(self.sessions, [email])

		u = frappe.get_doc("User", user)
		self.assertEqual(u.user_type, "Website User")
		self.assertEqual(u.first_name, "Ravi")
		roles = frappe.get_roles(user)
		self.assertIn("Pet Parent", roles)
		self.assertNotIn("System Manager", roles)
		self.assertNotIn("Service Provider", roles)

		pp = frappe.get_doc("Pet Parent", {"user": user})
		self.assertEqual((pp.full_name, pp.email, pp.mobile_no), ("Ravi Shah", email, mobile))
		self.assertEqual((pp.email_verified, pp.mobile_verified), (1, 0))

	def test_requires_terms_and_valid_ticket(self):
		with self.assertRaises(frappe.ValidationError):
			auth.complete_signup("x" * 43, "Asha", random_mobile(), accept_terms=0)
		with self.assertRaises(frappe.AuthenticationError):
			auth.complete_signup("x" * 43, "Asha", random_mobile(), accept_terms=1)

	def test_ticket_single_use_and_survives_validation_errors(self):
		email = random_email()
		token = auth.verify_otp(email, self.request_otp(email, "signup"))["signup_token"]
		for name, mobile in [("A", random_mobile()), ("Asha", "12345")]:
			with self.subTest(name=name, mobile=mobile):
				with self.assertRaises(frappe.ValidationError):
					auth.complete_signup(token, name, mobile, accept_terms=1)
		self.assertEqual(
			auth.complete_signup(token, "Asha", random_mobile(), accept_terms=1)["status"], "logged_in"
		)
		with self.assertRaises(frappe.AuthenticationError):
			auth.complete_signup(token, "Asha", random_mobile(), accept_terms=1)

	def test_duplicate_mobile_rejected(self):
		mobile = random_mobile()
		self.signup(mobile=mobile)
		email = random_email()
		token = auth.verify_otp(email, self.request_otp(email, "signup"))["signup_token"]
		with self.assertRaises(frappe.ValidationError):
			auth.complete_signup(token, "Other", mobile, accept_terms=1)

	def test_email_taken_between_verify_and_complete(self):
		email = random_email()
		token = auth.verify_otp(email, self.request_otp(email, "signup"))["signup_token"]
		self.signup(email=random_email())
		frappe.set_user("Administrator")
		frappe.get_doc(
			{"doctype": "User", "email": email, "first_name": "X", "send_welcome_email": 0}
		).insert()
		frappe.set_user("Guest")
		with self.assertRaises(frappe.ValidationError):
			auth.complete_signup(token, "Asha", random_mobile(), accept_terms=1)


class TestRedirect(AuthTestCase):
	def test_safe_redirect(self):
		self.assertEqual(auth._safe_redirect("/profile?x=1"), "/profile?x=1")
		for bad in [None, "", "https://evil.example", "//evil.example", "/\\evil", "profile"]:
			self.assertEqual(auth._safe_redirect(bad), "/profile")
