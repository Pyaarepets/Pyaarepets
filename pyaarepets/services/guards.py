"""Guards for fields that only the system (or a specific workflow method) may change."""

import frappe
from frappe import _


def ensure_unchanged(doc, fieldnames) -> None:
	"""Raise if any of ``fieldnames`` changed on an existing ``doc``.

	Workflow methods that legitimately change them set ``frappe.flags.pyaarepets_system_update``.
	"""
	if doc.is_new() or frappe.flags.pyaarepets_system_update:
		return
	for field in fieldnames:
		if doc.has_value_changed(field):
			frappe.throw(_("{0} cannot be changed.").format(_(doc.meta.get_label(field))))


class system_update:
	"""``with system_update(): doc.save()``: allow a workflow method to change guarded fields."""

	def __enter__(self):
		self._previous = frappe.flags.pyaarepets_system_update
		frappe.flags.pyaarepets_system_update = True

	def __exit__(self, *exc):
		frappe.flags.pyaarepets_system_update = self._previous
