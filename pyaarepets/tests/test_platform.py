"""Integration tests for install hooks, permission hooks, SMS delivery modes, dev-only OTP,
Google (Frappe Social Login Key) wiring and the password policy.

Run: bench --site <test-site> run-tests --app pyaarepets
"""

import random
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import frappe
from frappe.tests.utils import FrappeTestCase

from pyaarepets import install, permissions
from pyaarepets.api import auth, profile
from pyaarepets.services import accounts, otp_service, sms
from pyaarepets.utils.otp import is_valid_otp_format


def random_mobile() -> str:
	return "+91" + random.choice("6789") + "".join(random.choices("0123456789", k=9))


def make_end_user(account_type="Pet Parent", email=None) -> str:
	frappe.set_user("Administrator")
	return accounts.create_account(random_mobile(), "Test User", account_type, email)


class TestInstall(FrappeTestCase):
	def test_roles_exist_without_desk_access(self):
		install.ensure_roles()
		install.ensure_roles()  # idempotent
		for role in accounts.END_USER_ROLES:
			self.assertEqual(frappe.db.get_value("Role", role, "desk_access"), 0)

	def test_after_install_disables_frappe_self_signup(self):
		frappe.db.set_single_value("Website Settings", "disable_signup", 0)
		install.after_install()
		self.assertEqual(frappe.db.get_single_value("Website Settings", "disable_signup"), 1)

	def test_end_users_are_website_users(self):
		user = make_end_user("Service Provider")
		self.assertEqual(frappe.db.get_value("User", user, "user_type"), "Website User")


class TestPermissionHooks(FrappeTestCase):
	def test_query_conditions(self):
		user = make_end_user()
		self.assertEqual(permissions.profile_query_conditions("Administrator"), "")
		cond = permissions.profile_query_conditions(user)
		self.assertIn("`tabPyaarePets Profile`.`user` =", cond)
		self.assertIn(user, cond)

	def test_query_conditions_escape_input(self):
		cond = permissions.profile_query_conditions("x' OR '1'='1")
		self.assertNotIn("x' OR '1'='1'", cond.replace("\\'", ""))

	def test_has_permission(self):
		a, b = make_end_user(), make_end_user()
		doc = frappe.get_doc("PyaarePets Profile", {"user": a})
		self.assertTrue(permissions.profile_has_permission(doc, "read", a))
		self.assertFalse(permissions.profile_has_permission(doc, "read", b))
		self.assertTrue(permissions.profile_has_permission(doc, "write", "Administrator"))


class TestSmsDelivery(FrappeTestCase):
	def tearDown(self):
		frappe.flags.in_test = True

	def test_dev_mode_logs_instead_of_sending(self):
		with patch.object(sms, "is_dev_mode", return_value=True), patch("builtins.print") as printed:
			sms.send_otp("+919876543210", "123456")
		message = printed.call_args[0][0]
		self.assertIn("DEV ONLY", message)
		self.assertIn("+91******3210", message)  # number masked in logs

	def test_production_without_provider_fails_closed(self):
		with patch.object(sms, "is_dev_mode", return_value=False), patch.object(frappe, "log_error"):
			with self.assertRaises(frappe.ValidationError):
				sms.send_otp("+919876543210", "123456")

	def test_unknown_provider_rejected(self):
		with patch.dict(frappe.conf, {"pyaarepets_sms_provider": "nope"}):
			with self.assertRaises(frappe.ValidationError):
				sms.send_otp("+919876543210", "123456")

	def test_failed_send_does_not_leave_a_usable_otp(self):
		mobile = random_mobile()
		with patch.object(sms, "send_otp", side_effect=frappe.ValidationError("down")):
			with self.assertRaises(frappe.ValidationError):
				otp_service.issue_otp(mobile)
		self.assertIsNone(frappe.cache.get_value(f"pyaarepets:otp:{mobile}", expires=True))
		# no cooldown either, so the user can retry immediately
		self.assertIsNone(frappe.cache.get_value(f"pyaarepets:otp_cooldown:{mobile}", expires=True))


class TestDevFixedOtp(FrappeTestCase):
	def test_ignored_without_developer_mode(self):
		with patch.dict(frappe.conf, {"pyaarepets_dev_fixed_otp": "123456", "developer_mode": 0}):
			self.assertIsNone(otp_service._dev_fixed_otp())

	def test_used_in_developer_mode(self):
		with patch.dict(frappe.conf, {"pyaarepets_dev_fixed_otp": "123456", "developer_mode": 1}):
			self.assertEqual(otp_service._dev_fixed_otp(), "123456")

	def test_invalid_value_ignored(self):
		with patch.dict(frappe.conf, {"pyaarepets_dev_fixed_otp": "12ab", "developer_mode": 1}):
			self.assertIsNone(otp_service._dev_fixed_otp())

	def test_generated_otps_are_valid(self):
		self.assertTrue(is_valid_otp_format(otp_service.generate_otp()))


class TestGoogleSocialLogin(FrappeTestCase):
	"""Uses Frappe's own Google preset, exactly as an admin would configure it in Desk."""

	def setUp(self):
		frappe.set_user("Administrator")
		if frappe.db.exists("Social Login Key", "google"):
			frappe.delete_doc("Social Login Key", "google", force=True)
		key = frappe.new_doc("Social Login Key")
		key.get_social_login_provider("Google", initialize=True)
		key.update({"client_id": "test-client-id.apps.googleusercontent.com", "client_secret": "test-secret"})
		key.insert()
		frappe.set_user("Guest")

	def tearDown(self):
		frappe.set_user("Administrator")
		frappe.delete_doc("Social Login Key", "google", force=True)

	def test_google_authorize_url(self):
		providers = auth.get_social_login_providers("/profile")
		self.assertEqual([p["label"] for p in providers], ["Google"])
		url = urlparse(providers[0]["auth_url"])
		self.assertEqual(url.netloc, "accounts.google.com")
		qs = parse_qs(url.query)
		self.assertEqual(qs["client_id"], ["test-client-id.apps.googleusercontent.com"])
		self.assertTrue(qs["redirect_uri"][0].endswith("/api/method/frappe.integrations.oauth2_logins.login_via_google"))
		self.assertIn("email", qs["scope"][0])
		# Frappe stores the post-login redirect against the one-time state
		state = qs["state"][0]
		self.assertEqual(frappe.cache.get_value(f"frappe_oauth_login:{state}", expires=True), "/profile")

	def test_open_redirect_is_neutralised(self):
		url = auth.get_social_login_providers("https://evil.example")[0]["auth_url"]
		state = parse_qs(urlparse(url).query)["state"][0]
		self.assertEqual(frappe.cache.get_value(f"frappe_oauth_login:{state}", expires=True), "/profile")

	def test_disabled_key_hidden(self):
		frappe.set_user("Administrator")
		frappe.db.set_value("Social Login Key", "google", "enable_social_login", 0)
		frappe.set_user("Guest")
		self.assertEqual(auth.get_social_login_providers("/profile"), [])

	def test_google_cannot_create_accounts(self):
		from frappe.integrations.doctype.social_login_key.social_login_key import provider_allows_signup

		frappe.db.set_single_value("Website Settings", "disable_signup", 1)
		frappe.db.set_value("Social Login Key", "google", "sign_ups", "")
		self.assertFalse(provider_allows_signup("google"))


class TestPasswordPolicy(FrappeTestCase):
	def test_frappe_policy_enforced_when_enabled(self):
		email = f"policy.{frappe.generate_hash(length=6)}@example.com"
		user = make_end_user(email=email)
		frappe.set_user(user)
		# Set directly (not via change_settings) so the test also works on sites that never ran
		# the setup wizard, where System Settings cannot be saved as a document.
		old = {
			k: frappe.db.get_single_value("System Settings", k)
			for k in ("enable_password_policy", "minimum_password_score")
		}
		frappe.db.set_single_value("System Settings", {"enable_password_policy": 1, "minimum_password_score": 4})
		frappe.clear_cache()
		try:
			with self.assertRaises(frappe.ValidationError):
				profile.set_password("password123")  # long enough but weak
			profile.set_password("Correct-Horse-Battery-Staple-91!")
		finally:
			frappe.db.set_single_value("System Settings", old)
			frappe.clear_cache()
			frappe.set_user("Administrator")
