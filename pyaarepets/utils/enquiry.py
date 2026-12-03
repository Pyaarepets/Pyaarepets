"""Service Enquiry status rules. Pure Python (no Frappe import).

Submitted -> Responded -> Appointment Proposed -> Confirmed -> Completed / No Show,
with Cancelled (by the pet parent) and Declined (by the provider) as exits.
"""

PARENT = "parent"
PROVIDER = "provider"

FINAL_STATUSES = frozenset({"Completed", "No Show", "Cancelled", "Declined"})

# action -> (who may do it, statuses it is allowed from, resulting status)
ACTIONS = {
	"reply": (PROVIDER, {"Submitted", "Responded"}, "Responded"),
	"propose": (PROVIDER, {"Submitted", "Responded", "Appointment Proposed"}, "Appointment Proposed"),
	"decline": (PROVIDER, {"Submitted", "Responded", "Appointment Proposed"}, "Declined"),
	"complete": (PROVIDER, {"Confirmed"}, "Completed"),
	"no_show": (PROVIDER, {"Confirmed"}, "No Show"),
	"confirm": (PARENT, {"Appointment Proposed"}, "Confirmed"),
	"cancel": (PARENT, {"Submitted", "Responded", "Appointment Proposed", "Confirmed"}, "Cancelled"),
}


class InvalidTransition(ValueError):
	pass


def next_status(action: str, actor: str, current: str) -> str:
	"""Status after ``actor`` performs ``action`` on an enquiry in ``current`` status."""
	if action not in ACTIONS:
		raise InvalidTransition(f"Unknown action: {action}")
	who, allowed_from, result = ACTIONS[action]
	if actor != who:
		raise InvalidTransition("You can't do that on this enquiry.")
	if current not in allowed_from:
		raise InvalidTransition(f"This enquiry is {current.lower()} and can't be changed that way.")
	return result
