import frappe


def execute():
	"""Drop the removed verified scope column: approval notes stay internal, in the verification history."""
	if frappe.db.has_column("Service Provider", "verified_scope"):
		frappe.db.sql_ddl("alter table `tabService Provider` drop column `verified_scope`")
