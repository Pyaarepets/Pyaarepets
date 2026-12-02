"""Pure unit tests (no database). Run with either:

python -m unittest discover -s pyaarepets/tests -p "test_utils_pure.py"   (from backend/pyaarepets)
bench --site <test-site> run-tests --app pyaarepets
"""

import unittest
from datetime import datetime, timedelta

from pyaarepets.utils.enquiry import PARENT, PROVIDER, InvalidTransition, next_status
from pyaarepets.utils.masking import mask_email
from pyaarepets.utils.otp import OTP_LENGTH, generate_otp, hash_otp, is_valid_otp_format, otp_matches
from pyaarepets.utils.passport import expiry_from_choice, hash_token, looks_like_token, new_token
from pyaarepets.utils.pets import completeness
from pyaarepets.utils.phone import InvalidMobileNumber, normalize_indian_mobile
from pyaarepets.utils.validation import clean_text, is_valid_pincode


class TestNormalizeIndianMobile(unittest.TestCase):
	def test_accepts_common_formats(self):
		for raw in [
			"9876543210",
			"98765 43210",
			"098765-43210",
			"+91 98765 43210",
			"+919876543210",
			"919876543210",
			"00919876543210",
			" (987) 654-3210 ",
		]:
			with self.subTest(raw=raw):
				self.assertEqual(normalize_indian_mobile(raw), "+919876543210")

	def test_rejects_invalid(self):
		for raw in [None, 123, "", "12345", "5876543210", "98765432101", "+1 9876543210", "98765abcde"]:
			with self.subTest(raw=raw):
				with self.assertRaises(InvalidMobileNumber):
					normalize_indian_mobile(raw)


class TestOtp(unittest.TestCase):
	def test_generate_format(self):
		for _ in range(200):
			otp = generate_otp()
			self.assertEqual(len(otp), OTP_LENGTH)
			self.assertTrue(otp.isdigit())

	def test_format_validation(self):
		self.assertTrue(is_valid_otp_format("012345"))
		for bad in ["12345", "1234567", "12a456", "", None, 123456]:
			self.assertFalse(is_valid_otp_format(bad))

	def test_match_and_binding(self):
		h = hash_otp("123456", "+919876543210", "s3cret")
		self.assertTrue(otp_matches("123456", "+919876543210", "s3cret", h))
		self.assertFalse(otp_matches("123457", "+919876543210", "s3cret", h))
		# bound to the mobile number and the secret
		self.assertFalse(otp_matches("123456", "+919876543211", "s3cret", h))
		self.assertFalse(otp_matches("123456", "+919876543210", "other", h))
		self.assertFalse(otp_matches("123456", "+919876543210", "s3cret", ""))

	def test_hash_requires_secret(self):
		with self.assertRaises(ValueError):
			hash_otp("123456", "+919876543210", "")


class TestMaskEmail(unittest.TestCase):
	def test_mask(self):
		self.assertEqual(mask_email("asha.patel@gmail.com"), "as******el@gmail.com")
		self.assertEqual(mask_email("abcd@x.co"), "a***@x.co")
		self.assertEqual(mask_email("a@x.co"), "a*@x.co")
		self.assertEqual(mask_email("not-an-email"), "***")


if __name__ == "__main__":
	unittest.main()


class TestPetCompleteness(unittest.TestCase):
	def test_empty_and_full(self):
		self.assertEqual(completeness({}, set())[0], 0)
		pet = {
			"photo": "/files/m.jpg",
			"breed": "Indie",
			"date_of_birth": "2023-01-01",
			"sex": "Male",
			"microchip_id": "981",
		}
		self.assertEqual(completeness(pet, {"Vaccination", "Deworming", "Weight"}), (100, []))

	def test_unknown_sex_counts_as_missing_and_hint_order(self):
		percent, missing = completeness({"sex": "Unknown", "breed": "Indie"}, {"Weight"})
		self.assertEqual(percent, 25)
		self.assertEqual(missing[:2], ["a photo", "a date of birth"])
		self.assertIn("the sex", missing)


class TestPassportTokens(unittest.TestCase):
	def test_tokens_are_unique_and_hash_is_stable(self):
		a, b = new_token(), new_token()
		self.assertNotEqual(a, b)
		self.assertTrue(looks_like_token(a))
		self.assertEqual(hash_token(a), hash_token(a))
		self.assertEqual(len(hash_token(a)), 64)

	def test_shape_check(self):
		for bad in (None, "", "short", "x" * 65, "has spaces in it" * 3, "a/b" * 15):
			self.assertFalse(looks_like_token(bad), bad)

	def test_expiry_choices(self):
		now = datetime(2026, 12, 1, 9, 0)
		self.assertEqual(expiry_from_choice("24h", now), now + timedelta(hours=24))
		self.assertEqual(expiry_from_choice("30d", now), now + timedelta(days=30))
		self.assertIsNone(expiry_from_choice("never", now))
		with self.assertRaises(KeyError):
			expiry_from_choice("1y", now)


class TestEnquiryTransitions(unittest.TestCase):
	def test_happy_path(self):
		status = "Submitted"
		for action, actor in (
			("reply", PROVIDER),
			("propose", PROVIDER),
			("confirm", PARENT),
			("complete", PROVIDER),
		):
			status = next_status(action, actor, status)
		self.assertEqual(status, "Completed")

	def test_rejected_transitions(self):
		for action, actor, current in (
			("confirm", PARENT, "Submitted"),
			("reply", PARENT, "Submitted"),
			("cancel", PARENT, "Completed"),
			("complete", PROVIDER, "Appointment Proposed"),
			("fly", PROVIDER, "Submitted"),
		):
			with self.subTest(action=action, current=current), self.assertRaises(InvalidTransition):
				next_status(action, actor, current)


class TestValidation(unittest.TestCase):
	def test_pincode(self):
		self.assertTrue(is_valid_pincode("395007"))
		for bad in ("", "012345", "39500", "3950071", "39500a"):
			self.assertFalse(is_valid_pincode(bad), bad)

	def test_clean_text(self):
		self.assertEqual(clean_text("  Paws  &\n Claws "), "Paws & Claws")
		self.assertEqual(clean_text(None), "")
