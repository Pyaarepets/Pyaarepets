import frappe


def execute():
	"""Delete the one-grid "PyaarePets Admin" Dashboard, replaced by the sectioned workspace."""

	frappe.delete_doc_if_exists("Dashboard", "PyaarePets Admin")
