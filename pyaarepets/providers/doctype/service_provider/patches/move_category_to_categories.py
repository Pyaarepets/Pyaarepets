import frappe


def execute():
	"""Move each business category into the categories table"""
	columns = frappe.db.get_table_columns("Service Provider")
	if "category" not in columns:
		return
	sp = frappe.qb.DocType("Service Provider")
	for name, category in (
		frappe.qb.from_(sp).select(sp.name, sp.category).where(sp.category.isnotnull()).run()
	):
		doc = frappe.get_doc("Service Provider", name)
		if not doc.categories:
			doc.append("categories", {"service_category": category})
			doc.db_update_all()
