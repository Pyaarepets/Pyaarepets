"""Deliver OTPs by email through the site's **Default Outgoing** Email Account (e.g. Gmail).

Frappe-standard flow:
- Before anything is sent, the Default Outgoing account must be usable: it exists and Frappe can
  read its password. Otherwise the request fails with a clear message and an Error Log entry for
  the site admin, instead of telling the user "code sent" for an email that can never go out.
- ``frappe.sendmail`` creates an **Email Queue** record (message body redacted after sending).
- A background job (``short`` queue, enqueued after commit) sends that record right away with
  ``EmailQueue.send()``. Temporary SMTP problems never break the user's request; Frappe records
  them on the Email Queue and retries.
- In developer mode (or tests) the OTP is also printed to the server console, and a missing or
  unusable outgoing account is tolerated so local development works without SMTP.
"""

import frappe
from frappe import _

from pyaarepets.services import emails
from pyaarepets.services.otp_service import OTP_TTL_SECONDS
from pyaarepets.utils.masking import mask_email

UNAVAILABLE = "We can't send email right now. Please try again later."


def is_dev_mode() -> bool:
	return (
		bool(frappe.conf.get("developer_mode"))
		or bool(getattr(frappe, "in_test", False))
		or bool(frappe.flags.in_test)
	)


def outgoing_account_problem() -> str | None:
	"""Why the Default Outgoing Email Account cannot send, or None if it can."""
	from frappe.email.doctype.email_account.email_account import EmailAccount

	account = EmailAccount.find_default_outgoing()
	if not account:
		return "No Email Account is set as Default Outgoing."
	if account.no_smtp_authentication or account.auth_method == "OAuth":
		return None
	if not account.get_password(raise_exception=False):
		return (
			f"The password of Email Account '{account.name}' cannot be read. Open the Email Account, "
			"enter the password (e.g. the Gmail App Password) again and save. If other saved passwords "
			"also fail, the site's encryption_key was changed and must be restored."
		)
	return None


def send_otp_email(email: str, otp: str) -> None:
	if is_dev_mode():
		message = f"[PyaarePets DEV ONLY] OTP for {mask_email(email)} is {otp}"
		frappe.logger("pyaarepets.otp").info(message)
		print(message)  # visible in `bench start` console during local development

	if problem := outgoing_account_problem():
		if is_dev_mode():
			return
		frappe.log_error(title="PyaarePets: cannot send verification codes", message=problem)
		frappe.throw(_(UNAVAILABLE))

	subject, message = emails.render(emails.VERIFICATION_CODE, {"otp": otp, "minutes": OTP_TTL_SECONDS // 60})
	queue = frappe.sendmail(
		recipients=[email],
		subject=subject,
		message=message,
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
