"""SMS delivery for OTPs.

No SMS gateway has been chosen yet (see docs/15_DECISION_LOG.md, D-011). Until one is configured:
- in developer mode (or tests) the OTP is written to the server log/console, never to an API response;
- in any other mode sending fails closed with a generic error.

To add a provider later, implement it here and set ``pyaarepets_sms_provider`` in site_config.json.
Provider credentials must live in site_config.json / a secrets manager, never in git.
"""

import frappe
from frappe import _

from pyaarepets.utils.phone import mask_mobile


def is_dev_mode() -> bool:
	return bool(frappe.conf.get("developer_mode")) or bool(frappe.flags.in_test)


def send_otp(mobile: str, otp: str) -> None:
	provider = frappe.conf.get("pyaarepets_sms_provider")

	if not provider:
		if is_dev_mode():
			message = f"[PyaarePets DEV ONLY] OTP for {mask_mobile(mobile)} is {otp}"
			frappe.logger("pyaarepets.otp").info(message)
			print(message)  # visible in `bench start` console during local development
			return

		frappe.log_error(title="PyaarePets: SMS provider not configured")
		frappe.throw(_("OTP service is temporarily unavailable. Please try again later."))

	frappe.throw(_("SMS provider '{0}' is not supported yet.").format(provider))
