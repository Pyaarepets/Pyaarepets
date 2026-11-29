"""Pure unit tests (no database). Run with either:

    python -m unittest discover -s pyaarepets/tests -p "test_utils_pure.py"   (from backend/pyaarepets)
    bench --site <test-site> run-tests --app pyaarepets
"""

import unittest

from pyaarepets.utils.otp import OTP_LENGTH, generate_otp, hash_otp, is_valid_otp_format, otp_matches
from pyaarepets.utils.masking import mask_email
from pyaarepets.utils.phone import InvalidMobileNumber, mask_mobile, normalize_indian_mobile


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

	def test_mask(self):
		self.assertEqual(mask_mobile("+919876543210"), "+91******3210")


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
