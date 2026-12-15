import frappe


def execute():
	"""Set record count on pets"""
	counts = frappe.get_all(
		"Pet Health Record", fields=["pet", {"COUNT": "*", "as": "total"}], group_by="pet"
	)
	for row in counts:
		frappe.db.set_value("Pet", row.pet, "record_count", row.total, update_modified=False)
