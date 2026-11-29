"""Deliver OTPs by email through the site's **Default Outgoing** Email Account (e.g. Gmail).

- Uses Frappe's ``sendmail``. With ``now=True`` Frappe 16 sends right after the request's DB commit.
- The message body is redacted from Email Queue after sending, so codes do not linger in the database.
- In developer mode (or tests) the OTP is also printed to the server console, and a missing
  outgoing account is tolerated so local development works without SMTP.
- Outside developer mode, a missing outgoing account fails closed with a generic error.
"""

import frappe
from frappe import _

from pyaarepets.services.otp_service import OTP_TTL_SECONDS
from pyaarepets.utils.masking import mask_email

SUBJECTS = {
	"signup": "Your PyaarePets signup code",
	"login": "Your PyaarePets login code",
}


def is_dev_mode() -> bool:
	return (
		bool(frappe.conf.get("developer_mode"))
		or bool(getattr(frappe, "in_test", False))
		or bool(frappe.flags.in_test)
	)


def has_outgoing_account() -> bool:
	from frappe.email.doctype.email_account.email_account import EmailAccount

	return bool(EmailAccount.find_default_outgoing())


def render_message(otp: str, purpose: str) -> str:
	action = "create your PyaarePets account" if purpose == "signup" else "log in to PyaarePets"
	minutes = OTP_TTL_SECONDS // 60
	return f"""
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1d1a26">
  <h2 style="color:#f05d23;margin-bottom:4px">PyaarePets</h2>
  <p>Use this code to {action}:</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:16px 0">{otp}</p>
  <p>This code expires in {minutes} minutes and can be used once.</p>
  <p style="color:#6b6678;font-size:13px">If you did not request this code, you can ignore this email.
  Never share this code with anyone.</p>
</div>
"""


def make_sender(purpose: str):
	def send(email: str, otp: str) -> None:
		send_otp_email(email, otp, purpose)

	return send


def send_otp_email(email: str, otp: str, purpose: str) -> None:
	if is_dev_mode():
		message = f"[PyaarePets DEV ONLY] {purpose} OTP for {mask_email(email)} is {otp}"
		frappe.logger("pyaarepets.otp").info(message)
		print(message)  # visible in `bench start` console during local development

	if not has_outgoing_account():
		if is_dev_mode():
			return
		frappe.log_error(title="PyaarePets: no Default Outgoing Email Account for OTP emails")
		frappe.throw(_("We could not send the verification email right now. Please try again later."))

	frappe.sendmail(
		recipients=[email],
		subject=SUBJECTS[purpose],
		message=render_message(otp, purpose),
		now=True,
		retry=3,
		redact_message_after_send=True,
	)
