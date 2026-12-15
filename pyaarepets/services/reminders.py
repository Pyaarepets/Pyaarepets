"""Daily reminder job (scheduler_events in hooks.py).

Each open reminder is notified 7 days before, 1 day before and on its due date: in-app always,
and by email when the Pet Parent keeps "Reminder emails" on (PP-08 / PP-16). If the site can't
send email, the in-app notifications still go out and one Error Log says why.
"""

import frappe
from frappe import _
from frappe.utils import add_days, today

from pyaarepets.services.notifications import notify
from pyaarepets.services.otp_email import outgoing_account_problem

NOTIFY_DAYS_BEFORE = (7, 1, 0)


def send_due_reminders() -> None:
	due_dates = [add_days(today(), days) for days in NOTIFY_DAYS_BEFORE]
	email_problem = outgoing_account_problem()
	if email_problem:
		frappe.log_error(title="PyaarePets reminder emails not sent", message=email_problem)
	# One query: each reminder with its pet's name and its Pet Parent's contact settings.
	reminders = frappe.get_all(
		"Pet Reminder",
		filters={"status": ("in", ("Upcoming", "Snoozed")), "due_date": ("in", due_dates)},
		# not yet notified today
		or_filters=[["last_notified_on", "is", "not set"], ["last_notified_on", "<", today()]],
		fields=[
			"name",
			"due_date",
			"pet.pet_name as pet_name",
			"pet_parent.user as user",
			"pet_parent.email as email",
			"pet_parent.notify_reminders as notify_reminders",
		],
	)
	for reminder in reminders:
		if not reminder.user:
			continue
		subject = _("{0} has a reminder due on {1}").format(
			reminder.pet_name, frappe.format(reminder.due_date, "Date")
		)
		notify(reminder.user, subject, frappe._dict(doctype="Pet Reminder", name=reminder.name), "/reminders")
		if reminder.notify_reminders and not email_problem:
			frappe.sendmail(
				recipients=[reminder.email],
				subject=subject,
				message=_("Open PyaarePets to see the reminder."),
				reference_doctype="Pet Reminder",
				reference_name=reminder.name,
			)
	if reminders:
		frappe.db.set_value(
			"Pet Reminder",
			{"name": ("in", [r.name for r in reminders])},
			"last_notified_on",
			today(),
			update_modified=False,
		)
