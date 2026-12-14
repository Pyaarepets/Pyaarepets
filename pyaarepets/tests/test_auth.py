"""Integration tests for email-code sign-up and password reset (Frappe 16).

Run: bench --site <test-site> run-tests --app pyaarepets
Email delivery and session creation are stubbed; Redis cache and the database are real.
"""

from unittest.mock import MagicMock, patch

import frappe
from frappe.core.doctype.user.user import _get_user_for_update_password
from frappe.tests import IntegrationTestCase
from frappe.utils.oauth import create_oauth_state
from frappe.utils.password import check_password

from pyaarepets.api import auth
from pyaarepets.services import accounts, otp_service
from pyaarepets.tests.utils import PASSWORD, random_email, random_mobile
from pyaarepets.utils.phone import normalize_indian_mobile


class AuthTestCase(IntegrationTestCase):
	def setUp(self):
		frappe.set_user("Guest")
		self.sent: list[tuple[str, str]] = []
		self.sessions: list[str] = []
		self._patches = [
			patch(
				"pyaarepets.services.otp_email.send_otp_email",
				side_effect=lambda e, o: self.sent.append((e, o)),
			),
			patch("pyaarepets.services.session.start_session", side_effect=self.login),
		]
		for p in self._patches:
			p.start()

	def login(self, user: str) -> None:
		"""Stands in for LoginManager: the request continues as the new user."""
		self.sessions.append(user)
		frappe.set_user(user)

	def tearDown(self):
		for p in self._patches:
			p.stop()
		frappe.set_user("Administrator")

	def request_otp(self, email: str, purpose: str) -> str:
		frappe.cache.delete_value(f"pyaarepets:otp_cooldown:{email}")
		auth.send_otp(email, purpose)
		return self.sent[-1][1]

	def signup_token(self, email: str) -> str:
		return auth.verify_otp(email, self.request_otp(email, "signup"))["signup_token"]

	def signup(self, email=None, full_name="Asha Patel", account_type="Pet Parent") -> str:
		email = email or random_email()
		res = auth.verify_otp(email, self.request_otp(email, "signup"))
		self.assertEqual(res["status"], "signup_required")
		res = auth.complete_signup(res["signup_token"], full_name, PASSWORD, account_type)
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
			auth.send_otp(random_email(), "login")  # login is email + password or Google only

	def test_signup_code_is_emailed_and_never_returned(self):
		email = random_email()
		res = auth.send_otp(email.upper(), "signup")
		self.assertTrue(res["sent"])
		self.assertEqual(res["email"], email)  # normalised
		self.assertNotIn("otp", res)
		sent_to, otp = self.sent[0]
		self.assertEqual(sent_to, email)
		self.assertRegex(otp, r"^\d{6}$")
		state = frappe.cache.get_value(f"pyaarepets:otp:{email}", expires=True)
		self.assertEqual(state["purpose"], "signup")

	def test_otp_not_stored_in_plain_text(self):
		email = random_email()
		otp = self.request_otp(email, "signup")
		stored = frappe.cache.get_value(f"pyaarepets:otp:{email}", expires=True)
		self.assertNotIn(otp, str(stored))

	def test_signup_rejected_for_existing_email(self):
		email = self.signup()
		with self.assertRaises(frappe.ValidationError):
			auth.send_otp(email, "signup")

	def test_reset_rejected_for_unknown_email(self):
		with self.assertRaisesRegex(frappe.DoesNotExistError, "No account found"):
			auth.send_otp(random_email(), "reset")

	def test_reset_rejected_for_staff_user(self):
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
			auth.send_otp(staff.name, "reset")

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
		"""A signup code cannot be replayed as a reset code (purpose is part of the hash)."""
		email = random_email()
		otp = self.request_otp(email, "signup")
		state = frappe.cache.get_value(f"pyaarepets:otp:{email}", expires=True)
		state["purpose"] = "reset"
		frappe.cache.set_value(f"pyaarepets:otp:{email}", state, expires_in_sec=60)
		with self.assertRaises(frappe.AuthenticationError):
			auth.verify_otp(email, otp)

	def test_reset_code_returns_a_frappe_reset_key(self):
		for account_type in ("Pet Parent", "Service Provider"):
			with self.subTest(account_type=account_type):
				email = self.signup(account_type=account_type)
				sessions = len(self.sessions)
				res = auth.verify_otp(email, self.request_otp(email, "reset"))
				self.assertEqual(res["status"], "reset_allowed")
				# Frappe's own update_password accepts the key, so the new password goes through Frappe.
				self.assertEqual(_get_user_for_update_password(res["reset_key"], None).user, email)
				self.assertEqual(self.sent[-1][0], email)
				self.assertEqual(len(self.sessions), sessions)  # a reset code never logs anyone in

	def test_reset_codes_follow_the_system_settings_limit(self):
		"""10 reset codes an hour (System Settings), more than the 5 sign-up codes."""
		email = self.signup()
		frappe.cache.delete_value(f"pyaarepets:otp_sends:{email}")  # the sign-up code counted too
		for _ in range(10):
			self.request_otp(email, "reset")
		with self.assertRaises(frappe.RateLimitExceededError):
			self.request_otp(email, "reset")

	def test_disabled_user_blocked(self):
		email = self.signup()
		frappe.db.set_value("User", email, "enabled", 0)
		with self.assertRaises(frappe.AuthenticationError):
			auth.send_otp(email, "reset")


class TestCompleteSignup(AuthTestCase):
	def test_creates_website_user_with_password_and_pet_parent(self):
		email = random_email()
		user = self.signup(email, full_name="  Ravi   Shah ")
		self.assertEqual(user, email)
		self.assertEqual(self.sessions, [email])

		u = frappe.get_doc("User", user)
		self.assertEqual((u.user_type, u.first_name, u.mobile_no), ("Website User", "Ravi", None))
		check_password(user, PASSWORD)  # stored on the standard User
		roles = frappe.get_roles(user)
		self.assertIn("Pet Parent", roles)
		self.assertNotIn("System Manager", roles)
		self.assertNotIn("Service Provider", roles)

		pp = frappe.get_doc("Pet Parent", {"user": user})
		self.assertEqual(
			(pp.full_name, pp.email, pp.mobile_no, pp.email_verified), ("Ravi Shah", email, None, 1)
		)

	def test_signup_saves_optional_mobile_and_address(self):
		email, mobile = random_email(), random_mobile()
		token = self.signup_token(email)
		auth.complete_signup(
			token,
			"Asha Patel",
			PASSWORD,
			"Pet Parent",
			mobile_no=mobile,
			address=" 12 MG Road ",
			city="Surat",
			state="Gujarat",
			pincode="395007",
		)
		pp = frappe.get_doc("Pet Parent", {"user": email})
		self.assertEqual(
			(pp.mobile_no, pp.mobile_verified, pp.address, pp.city, pp.state, pp.pincode),
			(normalize_indian_mobile(mobile), 0, "12 MG Road", "Surat", "Gujarat", "395007"),
		)

	def test_bad_mobile_or_pincode_creates_no_account_and_keeps_the_ticket(self):
		frappe.set_user("Administrator")
		taken = self.signup(random_email(), "Ravi Shah")
		frappe.db.set_value("Pet Parent", {"user": taken}, "mobile_no", "+919000000001")
		email = random_email()
		token = self.signup_token(email)
		for contact, message in (
			({"mobile_no": "12345"}, "mobile"),
			({"mobile_no": "9000000001"}, "already registered"),
			({"pincode": "12"}, "6-digit pincode"),
		):
			with self.subTest(contact=contact):
				with self.assertRaisesRegex(frappe.ValidationError, message):
					auth.complete_signup(token, "Asha", PASSWORD, "Pet Parent", **contact)
				self.assertFalse(frappe.db.exists("User", email))
		self.assertEqual(auth.complete_signup(token, "Asha", PASSWORD, "Pet Parent")["status"], "logged_in")

	def test_business_signup_ignores_contact_fields(self):
		email = random_email("biz")
		auth.complete_signup(self.signup_token(email), "Kunal", PASSWORD, "Service Provider", pincode="12")
		self.assertIn("Service Provider", frappe.get_roles(email))

	def test_requires_valid_ticket_and_account_type(self):
		with self.assertRaises(frappe.AuthenticationError):
			auth.complete_signup("x" * 43, "Asha", PASSWORD, "Pet Parent")
		token = self.signup_token(random_email())
		with self.assertRaises(frappe.ValidationError):
			auth.complete_signup(token, "Asha", PASSWORD, account_type="Verifier")

	def test_business_signup_creates_user_without_pet_parent(self):
		email = self.signup(random_email("biz"), "Kunal Desai", "Service Provider")
		self.assertIn("Service Provider", frappe.get_roles(email))
		self.assertNotIn("Pet Parent", frappe.get_roles(email))
		self.assertFalse(frappe.db.exists("Pet Parent", {"user": email}))
		self.assertEqual(accounts.get_account_user(email), email)  # businesses log in the same way

	def test_ticket_single_use_and_survives_validation_errors(self):
		token = self.signup_token(random_email())
		for name, password in [("A", PASSWORD), ("Asha", "short")]:
			with self.subTest(name=name, password=password):
				with self.assertRaises(frappe.ValidationError):
					auth.complete_signup(token, name, password, "Pet Parent")
		self.assertEqual(auth.complete_signup(token, "Asha", PASSWORD, "Pet Parent")["status"], "logged_in")
		with self.assertRaises(frappe.AuthenticationError):
			auth.complete_signup(token, "Asha", PASSWORD, "Pet Parent")

	def test_short_password_message(self):
		token = self.signup_token(random_email())
		with self.assertRaisesRegex(frappe.ValidationError, "at least 8 characters"):
			auth.complete_signup(token, "Asha", "1234567", "Pet Parent")

	def test_email_taken_between_verify_and_complete(self):
		email = random_email()
		token = self.signup_token(email)
		frappe.set_user("Administrator")
		frappe.get_doc(
			{"doctype": "User", "email": email, "first_name": "X", "send_welcome_email": 0}
		).insert()
		frappe.set_user("Guest")
		with self.assertRaisesRegex(frappe.ValidationError, "already registered"):
			auth.complete_signup(token, "Asha", PASSWORD, "Pet Parent")

	def test_duplicate_email_message_names_the_account_type(self):
		for account_type, message in (
			("Pet Parent", "as a Pet Parent"),
			("Service Provider", "as a business"),
		):
			with self.subTest(account_type=account_type):
				existing = self.signup(account_type=account_type)
				with self.assertRaisesRegex(frappe.ValidationError, f"already registered {message}"):
					auth.send_otp(existing, "signup")


class TestAccountExists(AuthTestCase):
	def test_tells_known_from_unknown_email(self):
		email = random_email()
		frappe.get_doc({"doctype": "User", "email": email, "first_name": "Known"}).insert(
			ignore_permissions=True
		)
		self.assertEqual(auth.account_exists(f"  {email.upper()} "), {"exists": True})
		self.assertEqual(auth.account_exists(random_email()), {"exists": False})

	def test_invalid_email_rejected(self):
		with self.assertRaisesRegex(frappe.ValidationError, "valid email"):
			auth.account_exists("not-an-email")


class TestGoogleLogin(IntegrationTestCase):
	"""Frappe's real Google sign-in runs; only Google's answer (the user info) is faked."""

	def setUp(self):
		frappe.set_user("Guest")
		frappe.local.response = frappe._dict()
		frappe.local.login_manager = MagicMock()
		if not frappe.db.exists("Social Login Key", "google"):
			key = frappe.new_doc("Social Login Key")
			key.social_login_provider = "Google"
			key.get_social_login_provider("Google", initialize=True)
			key.client_id, key.client_secret = "test-client", "test-secret"
			key.insert(ignore_permissions=True)
		frappe.db.set_value("Social Login Key", "google", "sign_ups", "Allow")

	def tearDown(self):
		frappe.set_user("Administrator")

	def sign_in(self, email: str, code="code", state=None, error: Exception | None = None):
		info = {
			"id": "g-1",
			"email": email,
			"verified_email": True,
			"given_name": "Gita",
			"family_name": "Shah",
		}
		with patch("frappe.utils.oauth.get_info_via_oauth", return_value=info, side_effect=error) as google:
			auth.login_via_google(
				code=code, state=create_oauth_state("/reminders") if state is None else state
			)
		return google, frappe.local.response

	def assertSentBack(self, response, reason):
		self.assertEqual((response.type, response.location), ("redirect", f"/sign-in?google={reason}"))
		self.assertNotIn("http_status_code", response)

	def test_new_user_is_created_and_logged_in(self):
		email = random_email()
		_, response = self.sign_in(email.upper())
		self.assertEqual((response.type, response.location), ("redirect", "/reminders"))
		self.assertEqual(frappe.db.get_value("User", email, "user_type"), "Website User")
		frappe.local.login_manager.login_as.assert_called_once_with(email)

	def test_existing_user_logs_into_the_same_account(self):
		email = random_email()
		frappe.get_doc({"doctype": "User", "email": email, "first_name": "Asha"}).insert(
			ignore_permissions=True
		)
		_, response = self.sign_in(email)
		self.assertEqual(response.location, "/reminders")
		self.assertEqual(frappe.db.get_value("User", email, "first_name"), "Asha")

	def test_cancelled_at_google(self):
		google, response = self.sign_in(random_email(), code=None)
		self.assertSentBack(response, "cancelled")
		google.assert_not_called()

	def test_expired_or_reused_attempt_never_reaches_google(self):
		google, response = self.sign_in(random_email(), state="not-a-real-state")
		self.assertSentBack(response, "expired")
		google.assert_not_called()

	def test_google_refuses_the_code(self):
		email = random_email()
		_, response = self.sign_in(email, error=KeyError("access_token"))
		self.assertSentBack(response, "failed")
		self.assertFalse(frappe.db.exists("User", email))

	def test_disabled_account(self):
		email = random_email()
		frappe.get_doc({"doctype": "User", "email": email, "first_name": "Asha", "enabled": 0}).insert(
			ignore_permissions=True
		)
		_, response = self.sign_in(email)
		self.assertSentBack(response, "disabled")
		frappe.local.login_manager.login_as.assert_not_called()

	def test_sign_ups_turned_off(self):
		frappe.db.set_value("Social Login Key", "google", "sign_ups", "Deny")
		email = random_email()
		_, response = self.sign_in(email)
		self.assertSentBack(response, "signup_off")
		self.assertFalse(frappe.db.exists("User", email))


class TestRedirect(AuthTestCase):
	def test_safe_redirect(self):
		self.assertEqual(auth._safe_redirect("/my-profile?x=1"), "/my-profile?x=1")
		for bad in [None, "", "https://evil.example", "//evil.example", "/\\evil", "profile"]:
			self.assertEqual(auth._safe_redirect(bad), "/home")
