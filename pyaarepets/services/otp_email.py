"""Deliver OTPs by email through the site's **Default Outgoing** Email Account (e.g. Gmail).

Frappe-standard flow:
- ``frappe.sendmail`` creates an **Email Queue** record (message body redacted after sending).
- A background job (``short`` queue, enqueued after commit) sends that record right away with
  ``EmailQueue.send()``. SMTP problems therefore never break the user's request; Frappe records
  the error on the Email Queue and its scheduler retries "Not Sent" emails.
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

	queue = frappe.sendmail(
		recipients=[email],
		subject=SUBJECTS[purpose],
		message=render_message(otp, purpose),
		retry=3,
		redact_message_after_send=True,
	)
	if queue:
		frappe.enqueue(
			"pyaarepets.services.otp_email.deliver_queued_email",
			queue="short",
			enqueue_after_commit=True,
			email_queue=queue.name,
		)


def deliver_queued_email(email_queue: str) -> None:
	"""Background job: send one Email Queue record now.

	Runs as a system job, so no user permission check is needed (OTP requests come from guests).
	"""
	from frappe.email.doctype.email_queue.email_queue import EmailQueue

	if record := EmailQueue.find(email_queue):
		record.send()
