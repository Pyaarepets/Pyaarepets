"""Integration tests for install hooks, permission hooks, OTP email delivery,
dev-only OTP, Google (Frappe Social Login Key), password policy and the v0.2 migration patch.

Run: bench --site <test-site> run-tests --app pyaarepets
"""

from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import frappe
from frappe.tests import IntegrationTestCase

from pyaarepets import install, permissions
from pyaarepets.api import auth, profile
from pyaarepets.patches.v0_2 import migrate_pyaarepets_profile_to_pet_parent as migration
from pyaarepets.services import accounts, emails, otp_email, otp_service
from pyaarepets.tests.utils import PASSWORD, make_pet_parent, random_email, random_mobile
from pyaarepets.utils.otp import is_valid_otp_format


class TestInstall(IntegrationTestCase):
	def test_erpnext_is_a_required_app(self):
		# Issue / Issue Type come from ERPNext; without this a Frappe-only site fails on migrate.
		self.assertIn("frappe/erpnext", frappe.get_hooks("required_apps", app_name="pyaarepets"))

	def test_pet_parent_role_without_desk_access(self):
		install.ensure_roles()
		install.ensure_roles()  # idempotent
		self.assertEqual(frappe.db.get_value("Role", "Pet Parent", "desk_access"), 0)
		self.assertEqual(frappe.db.get_value("Role", "Service Provider", "desk_access"), 0)
		self.assertEqual(frappe.db.get_value("Role", "Verifier", "desk_access"), 1)

	def test_install_adds_default_services_once(self):
		install.add_default_services()
		for category, services in install.DEFAULT_SERVICES.items():
			for service in services:
				self.assertEqual(frappe.db.get_value("Service", service, "category"), category)
		frappe.delete_doc("Service", "Pet sitting visit")
		install.after_migrate()  # migrate keeps services staff deleted
		self.assertFalse(frappe.db.exists("Service", "Pet sitting visit"))

	def test_install_adds_default_breeds_once(self):
		install.add_default_breeds()
		for species, breeds in install.DEFAULT_BREEDS.items():
			for breed in breeds:
				self.assertEqual(frappe.db.get_value("Breed", breed, "species"), species)
		frappe.delete_doc("Breed", "Mixed breed cat")
		install.after_migrate()  # migrate keeps breeds staff deleted
		self.assertFalse(frappe.db.exists("Breed", "Mixed breed cat"))

	def test_issue_types_seeded(self):
		install.ensure_records()
		install.ensure_records()  # idempotent
		for issue_type in ("Enquiries", "Listing Report"):
			self.assertTrue(frappe.db.exists("Issue Type", issue_type))

	def test_install_and_patch_allow_10_password_reset_links(self):
		from pyaarepets.pyaarepets.doctype.pet_parent.patches import set_password_reset_limit

		for run in (install.after_install, set_password_reset_limit.execute):
			frappe.db.set_single_value("System Settings", "password_reset_limit", 3)
			run()
			self.assertEqual(frappe.db.get_single_value("System Settings", "password_reset_limit"), 10)

	def test_after_install_disables_frappe_self_signup(self):
		frappe.db.set_single_value("Website Settings", "disable_signup", 0)
		install.after_install()
		self.assertEqual(frappe.db.get_single_value("Website Settings", "disable_signup"), 1)

	def test_install_and_migrate_remove_sent_via_erpnext_footer(self):
		from frappe.email.email_body import get_footer

		for hook in (install.after_install, install.after_migrate):
			frappe.db.set_single_value("System Settings", "disable_standard_email_footer", 0)
			frappe.db.set_default("disable_standard_email_footer", 0)
			self.assertIn("ERPNext", get_footer(None))  # reproduces the founder's report

			hook()
			self.assertEqual(
				frappe.db.get_single_value("System Settings", "disable_standard_email_footer"), 1
			)
			self.assertNotIn("ERPNext", get_footer(None))

	def test_pet_parents_are_website_users(self):
		self.assertEqual(frappe.db.get_value("User", make_pet_parent(), "user_type"), "Website User")


class TestPermissionHooks(IntegrationTestCase):
	def test_query_conditions(self):
		user = make_pet_parent()
		self.assertEqual(permissions.pet_parent_query_conditions("Administrator"), "")
		cond = permissions.pet_parent_query_conditions(user)
		self.assertIn("`tabPet Parent`.`user` =", cond)
		self.assertIn(user, cond)

	def test_query_conditions_escape_input(self):
		cond = permissions.pet_parent_query_conditions("x' OR '1'='1")
		self.assertNotIn("x' OR '1'='1'", cond.replace("\\'", ""))

	def test_has_permission(self):
		a, b = make_pet_parent(), make_pet_parent()
		doc = frappe.get_doc("Pet Parent", {"user": a})
		self.assertTrue(permissions.pet_parent_has_permission(doc, "read", a))
		self.assertFalse(permissions.pet_parent_has_permission(doc, "read", b))
		self.assertTrue(permissions.pet_parent_has_permission(doc, "write", "Administrator"))


class TestEmails(IntegrationTestCase):
	"""Email Templates editable in Desk, the shared layout and the welcome email."""

	def welcome(self, account_type, problem=None):
		with (
			patch.object(otp_email, "outgoing_account_problem", return_value=problem),
			patch.object(frappe, "sendmail") as sendmail,
			patch.object(frappe, "log_error") as log_error,
		):
			emails.send_welcome("asha@example.com", "Asha Patel", account_type)
		return sendmail, log_error

	def test_templates_are_created_and_desk_edits_are_kept(self):
		emails.ensure_email_templates()
		for name in emails.DEFAULTS:
			self.assertTrue(frappe.db.exists("Email Template", name))
		subject = frappe.db.get_value("Email Template", emails.WELCOME_PET_PARENT, "subject")
		self.addCleanup(frappe.db.set_value, "Email Template", emails.WELCOME_PET_PARENT, "subject", subject)
		frappe.db.set_value("Email Template", emails.WELCOME_PET_PARENT, "subject", "Edited in Desk")
		emails.ensure_email_templates()
		self.assertEqual(
			frappe.db.get_value("Email Template", emails.WELCOME_PET_PARENT, "subject"), "Edited in Desk"
		)

	def test_guest_code_email_still_renders_when_the_template_was_deleted_in_desk(self):
		# Regression: Frappe reports a missing doc to Guest as "no permission for Email Template".
		frappe.delete_doc("Email Template", emails.VERIFICATION_CODE, force=True)
		self.addCleanup(emails.ensure_email_templates)
		frappe.set_user("Guest")
		self.addCleanup(frappe.set_user, "Administrator")
		with patch.object(frappe, "log_error") as log_error:
			subject, html = emails.render(emails.VERIFICATION_CODE, {"otp": "654321", "minutes": 5})
		self.assertEqual(subject, emails.DEFAULTS[emails.VERIFICATION_CODE][0])
		self.assertIn("654321", html)
		log_error.assert_called_once()
		self.assertFalse(frappe.db.exists("Email Template", emails.VERIFICATION_CODE))

	def test_layout_shows_the_app_logo_when_set(self):
		_subject, html = emails.render(emails.VERIFICATION_CODE, {"otp": "1", "minutes": 5})
		self.assertIn("🐾 PyaarePets", html)
		logo = frappe.db.get_single_value("Website Settings", "app_logo")
		self.addCleanup(frappe.db.set_single_value, "Website Settings", "app_logo", logo)
		frappe.db.set_single_value("Website Settings", "app_logo", "/files/logo.png")
		_subject, html = emails.render(emails.VERIFICATION_CODE, {"otp": "1", "minutes": 5})
		self.assertIn('src="' + frappe.utils.get_url("/files/logo.png"), html)
		self.assertNotIn("🐾 PyaarePets", html)

	def test_welcome_for_a_pet_parent(self):
		sendmail, _log = self.welcome("Pet Parent")
		kwargs = sendmail.call_args.kwargs
		self.assertEqual(kwargs["recipients"], ["asha@example.com"])
		self.assertEqual(kwargs["subject"], "Welcome to PyaarePets, Asha!")
		self.assertIn("Add your first pet", kwargs["message"])
		self.assertIn(frappe.utils.get_url("/pets?add=1"), kwargs["message"])
		self.assertNotIn("reply to this email", kwargs["message"])

	def test_welcome_for_a_business(self):
		sendmail, _log = self.welcome("Service Provider")
		message = sendmail.call_args.kwargs["message"]
		self.assertIn("Start your application", message)
		self.assertIn(frappe.utils.get_url("/business"), message)

	def test_welcome_without_email_account_is_logged_not_raised(self):
		sendmail, log_error = self.welcome(
			"Pet Parent", problem="No Email Account is set as Default Outgoing."
		)
		sendmail.assert_not_called()
		log_error.assert_called_once()

	def test_sign_up_sends_one_welcome_email(self):
		with patch.object(emails, "send_welcome") as send_welcome:
			user = accounts.create_account(random_email(), "Asha Patel", "Pet Parent", PASSWORD)
			with self.assertRaises(frappe.ValidationError):
				accounts.setup_account(user, "Asha Patel", "Pet Parent")
		send_welcome.assert_called_once_with(user, "Asha Patel", "Pet Parent")


class TestOtpEmail(IntegrationTestCase):
	"""Delivery through the site's Default Outgoing Email Account (e.g. Gmail)."""

	def send(self, problem=None, dev=False, **patches):
		with (
			patch.object(otp_email, "outgoing_account_problem", return_value=problem),
			patch.object(otp_email, "is_dev_mode", return_value=dev),
			patch.object(frappe, "sendmail", return_value=frappe._dict(name="EQ-TEST")) as sendmail,
			patch.object(frappe, "enqueue") as enqueue,
			patch.object(frappe, "log_error") as log_error,
		):
			otp_email.send_otp_email("asha@example.com", "482913")
		return sendmail, enqueue, log_error

	def test_queues_via_frappe_sendmail_and_sends_in_background(self):
		sendmail, enqueue, _log = self.send()
		kwargs = sendmail.call_args.kwargs
		self.assertEqual(kwargs["recipients"], ["asha@example.com"])
		self.assertEqual(kwargs["subject"], "Your PyaarePets verification code")
		self.assertIn("482913", kwargs["message"])
		self.assertTrue(kwargs["redact_message_after_send"])
		self.assertNotIn("now", kwargs)  # never send inside the user's request
		enqueue.assert_called_once_with(
			"pyaarepets.services.otp_email.deliver_queued_email",
			queue="short",
			enqueue_after_commit=True,
			email_queue="EQ-TEST",
		)

	def test_unusable_account_fails_clearly_and_logs_the_cause(self):
		"""Root-cause fix: never claim a code was sent when the mail account cannot send."""
		problem = "The password of Email Account 'Pyaarepets' cannot be read."
		with self.assertRaises(frappe.ValidationError) as ctx:
			self.send(problem=problem)
		self.assertIn("We can't send email right now", str(ctx.exception))

	def test_unusable_account_is_logged_for_the_admin(self):
		problem = "No Email Account is set as Default Outgoing."
		with (
			patch.object(otp_email, "outgoing_account_problem", return_value=problem),
			patch.object(otp_email, "is_dev_mode", return_value=False),
			patch.object(frappe, "sendmail") as sendmail,
			patch.object(frappe, "log_error") as log_error,
		):
			with self.assertRaises(frappe.ValidationError):
				otp_email.send_otp_email("asha@example.com", "482913")
		sendmail.assert_not_called()
		log_error.assert_called_once_with(title="PyaarePets: cannot send verification codes", message=problem)

	def test_dev_mode_prints_masked_email_and_tolerates_unusable_account(self):
		with patch("builtins.print") as printed:
			sendmail, _enqueue, _log = self.send(
				problem="No Email Account is set as Default Outgoing.", dev=True
			)
		line = printed.call_args[0][0]
		self.assertIn("DEV ONLY", line)
		self.assertIn("a***@example.com", line)
		self.assertNotIn("asha@example.com", line)
		sendmail.assert_not_called()

	def test_message_content(self):
		subject, html = emails.render(emails.VERIFICATION_CODE, {"otp": "123456", "minutes": 5})
		self.assertEqual(subject, "Your PyaarePets verification code")
		self.assertIn("Here's your verification code:", html)
		self.assertIn("123456", html)
		self.assertIn("It expires in 5 minutes.", html)
		self.assertIn("Didn't ask for this? You can ignore this email.", html)
		self.assertNotIn("ERPNext", html)
		self.assertNotIn("Surat", html)
		self.assertNotIn("&lt;p", html)  # the template's HTML is not escaped by the layout

	def test_outgoing_account_problem(self):
		from frappe.email.doctype.email_account.email_account import EmailAccount

		def account(**kw):
			doc = frappe._dict(
				{"name": "Pyaarepets", "no_smtp_authentication": 0, "auth_method": "Basic", **kw}
			)
			doc.get_password = lambda raise_exception=True: kw.get("password")
			return doc

		cases = [
			(None, "No Email Account is set as Default Outgoing."),
			(account(password=None), "cannot be read"),  # e.g. encrypted with another site's key
			(account(password="app-password"), None),
			(account(password=None, no_smtp_authentication=1), None),
			(account(password=None, auth_method="OAuth"), None),
		]
		for found, expected in cases:
			with (
				self.subTest(expected=expected),
				patch.object(EmailAccount, "find_default_outgoing", return_value=found),
			):
				problem = otp_email.outgoing_account_problem()
				if expected is None:
					self.assertIsNone(problem)
				else:
					self.assertIn(expected, problem)

	def test_unreadable_password_is_detected_with_a_real_email_account(self):
		"""Reproduces the reported error: a password stored with a different encryption key."""
		from cryptography.fernet import Fernet

		name = f"PP Test {frappe.generate_hash(length=6)}"
		frappe.set_user("Administrator")
		acc = frappe.get_doc(
			{
				"doctype": "Email Account",
				"email_account_name": name,
				"email_id": f"{frappe.generate_hash(length=6)}@example.com",
				"enable_outgoing": 1,
				"enable_incoming": 0,
				"smtp_server": "127.0.0.1",
				"smtp_port": 1,
				"awaiting_password": 1,
			}
		)
		acc.flags.ignore_validate = True
		acc.insert(ignore_permissions=True)
		# Store a password encrypted with a different key: exactly the reported situation.
		other = Fernet(Fernet.generate_key()).encrypt(b"app-password").decode()
		frappe.db.sql(
			"""insert into `__Auth` (doctype, name, fieldname, password, encrypted)
			values ('Email Account', %s, 'password', %s, 1)""",
			(acc.name, other),
		)
		from frappe.email.doctype.email_account.email_account import EmailAccount

		with patch.object(
			EmailAccount, "find_default_outgoing", return_value=frappe.get_doc("Email Account", acc.name)
		):
			self.assertIn("cannot be read", otp_email.outgoing_account_problem())

	def test_failed_send_leaves_no_usable_code_or_cooldown(self):
		email = random_email()

		def boom(_email, _otp):
			raise frappe.ValidationError("down")

		with self.assertRaises(frappe.ValidationError):
			otp_service.issue_otp(email, "signup", boom)
		self.assertIsNone(frappe.cache.get_value(f"pyaarepets:otp:{email}", expires=True))
		self.assertIsNone(frappe.cache.get_value(f"pyaarepets:otp_cooldown:{email}", expires=True))

	def test_background_job_sends_the_queue_record(self):
		from unittest.mock import MagicMock

		from frappe.email.doctype.email_queue.email_queue import EmailQueue

		record = MagicMock()
		with patch.object(EmailQueue, "find", return_value=record) as find:
			otp_email.deliver_queued_email("EQ-TEST")
		find.assert_called_once_with("EQ-TEST")
		record.send.assert_called_once_with()

	def test_background_job_ignores_missing_record(self):
		from frappe.email.doctype.email_queue.email_queue import EmailQueue

		with patch.object(EmailQueue, "find", return_value=None):
			otp_email.deliver_queued_email("missing")  # must not raise


class TestDevFixedOtp(IntegrationTestCase):
	def test_ignored_without_developer_mode(self):
		with patch.dict(frappe.conf, {"pyaarepets_dev_fixed_otp": "123456", "developer_mode": 0}):
			self.assertIsNone(otp_service._dev_fixed_otp())

	def test_used_in_developer_mode(self):
		with patch.dict(frappe.conf, {"pyaarepets_dev_fixed_otp": "123456", "developer_mode": 1}):
			self.assertEqual(otp_service._dev_fixed_otp(), "123456")

	def test_invalid_value_ignored(self):
		with patch.dict(frappe.conf, {"pyaarepets_dev_fixed_otp": "12ab", "developer_mode": 1}):
			self.assertIsNone(otp_service._dev_fixed_otp())

	def test_invalid_purpose_rejected(self):
		with self.assertRaises(frappe.ValidationError):
			otp_service.issue_otp(random_email(), "login", lambda e, o: None)

	def test_generated_otps_are_valid(self):
		self.assertTrue(is_valid_otp_format(otp_service.generate_otp()))


class TestGoogleSocialLogin(IntegrationTestCase):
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
		providers = auth.get_social_login_providers("/my-profile")
		self.assertEqual([p["label"] for p in providers], ["Google"])
		url = urlparse(providers[0]["auth_url"])
		self.assertEqual(url.netloc, "accounts.google.com")
		qs = parse_qs(url.query)
		self.assertEqual(qs["client_id"], ["test-client-id.apps.googleusercontent.com"])
		self.assertTrue(
			qs["redirect_uri"][0].endswith("/api/method/frappe.integrations.oauth2_logins.login_via_google")
		)
		self.assertIn("email", qs["scope"][0])
		state = qs["state"][0]
		self.assertEqual(frappe.cache.get_value(f"frappe_oauth_login:{state}", expires=True), "/my-profile")

	def test_open_redirect_is_neutralised(self):
		url = auth.get_social_login_providers("https://evil.example")[0]["auth_url"]
		state = parse_qs(urlparse(url).query)["state"][0]
		self.assertEqual(frappe.cache.get_value(f"frappe_oauth_login:{state}", expires=True), "/home")

	def test_disabled_key_hidden(self):
		frappe.set_user("Administrator")
		frappe.db.set_value("Social Login Key", "google", "enable_social_login", 0)
		frappe.set_user("Guest")
		self.assertEqual(auth.get_social_login_providers("/my-profile"), [])

	def test_google_cannot_create_accounts(self):
		from frappe.integrations.doctype.social_login_key.social_login_key import provider_allows_signup

		frappe.db.set_single_value("Website Settings", "disable_signup", 1)
		frappe.db.set_value("Social Login Key", "google", "sign_ups", "")
		self.assertFalse(provider_allows_signup("google"))


class TestPasswordPolicy(IntegrationTestCase):
	def test_frappe_policy_enforced_when_enabled(self):
		user = make_pet_parent()
		frappe.set_user(user)
		# Set directly so the test also works on sites that never ran the setup wizard.
		keys = ("enable_password_policy", "minimum_password_score")
		old = {k: frappe.db.get_single_value("System Settings", k) for k in keys}
		frappe.db.set_single_value(
			"System Settings", {"enable_password_policy": 1, "minimum_password_score": 4}
		)
		frappe.clear_cache()
		try:
			with self.assertRaises(frappe.ValidationError):
				accounts.clean_password("password123", user)  # long enough but weak (used at sign-up)
			accounts.clean_password("Correct-Horse-Battery-Staple-91!", user)
		finally:
			frappe.db.set_single_value("System Settings", old)
			frappe.clear_cache()
			frappe.set_user("Administrator")


class TestMigrationPatch(IntegrationTestCase):
	"""v0_2: PyaarePets Profile -> Pet Parent. Also verified on a real v16 site with 17 legacy rows."""

	def test_noop_when_old_doctype_absent(self):
		self.assertFalse(frappe.db.exists("DocType", migration.OLD))
		migration.execute()  # must not raise

	def test_row_mapping(self):
		frappe.set_user("Administrator")
		email = random_email("legacy")
		frappe.get_doc(
			{"doctype": "User", "email": email, "first_name": "Legacy", "send_welcome_email": 0}
		).insert()
		row = {
			"user": email,
			"full_name": "Legacy Parent",
			"mobile_no": random_mobile(),
			"email": None,
			"city": "Surat",
			"pincode": "395007",
			"preferred_language": "Gujarati",
		}
		name = migration.migrate_row(row)
		doc = frappe.get_doc("Pet Parent", name)
		self.assertEqual((doc.email, doc.preferred_language), (email, "gu"))
		self.assertEqual((doc.email_verified, doc.mobile_verified), (0, 1))
		self.assertIn("Pet Parent", frappe.get_roles(email))
		self.assertIsNone(migration.migrate_row(row))  # idempotent

	def test_rows_for_missing_users_are_skipped(self):
		self.assertIsNone(migration.build_pet_parent({"user": "ghost@example.com"}))
		self.assertIsNone(migration.build_pet_parent({}))


EXPECTED_DOCPERMS = {
	"Pet": {"Pet Parent": "rwcd"},
	"Pet Health Record": {"Pet Parent": "rwcd"},
	"Pet Reminder": {"Pet Parent": "rwcd"},
	"Pet Passport Share": {"Pet Parent": "rwcd"},
	"Breed": {"Pet Parent": "r", "Service Provider": "r", "Verifier": "r"},
	"Service": {"Pet Parent": "r", "Service Provider": "r", "Verifier": "r"},
	"Service Category": {"Verifier": "r"},
	"Service Provider": {"Verifier": "rw", "Support Team": "r", "Service Provider": "rwc"},
	"Service Enquiry": {"Pet Parent": "rwc", "Service Provider": "rw"},
	"Chat": {"Pet Parent": "rc", "Service Provider": "r"},
	"Chat Message": {"Pet Parent": "rc", "Service Provider": "rc"},
	"Push Subscription": {"Pet Parent": "rc", "Service Provider": "rc"},
	"Web Push Settings": {},
	"Pet Parent": {"Pet Parent": "rwc"},
}


class TestDocPerms(IntegrationTestCase):
	"""DocPerm matrix (DocPerm write/create/delete default to 1, so zeros must stay explicit)."""

	def test_role_permissions(self):
		for doctype, roles in EXPECTED_DOCPERMS.items():
			actual = {
				p.role: "".join(f[0] for f in ("read", "write", "create", "delete") if p.get(f))
				for p in frappe.get_meta(doctype).permissions
				if p.role != "System Manager" and not p.permlevel
			}
			self.assertEqual(actual, roles, doctype)


class TestServiceWorker(IntegrationTestCase):
	def test_served_at_site_root_as_javascript_unchanged(self):
		# Scope "/" needs the worker at the site root; Frappe renders www files through Jinja.
		from frappe.utils import set_request
		from frappe.website.serve import get_response

		set_request(method="GET", path="/sw.js")
		response = get_response()
		self.assertEqual(response.status_code, 200)
		self.assertEqual(response.mimetype, "text/javascript")
		with open(frappe.get_app_path("pyaarepets", "www", "sw.js")) as f:
			self.assertEqual(response.get_data(as_text=True).strip(), f.read().strip())
