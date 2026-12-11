
import frappe

from pyaarepets.services.pet_photos import ensure_profile_photo, remove_duplicate_photos


def execute():
	"""Set a profile photo for pets that have photos but none chosen"""
	for name in frappe.get_all(
		"File", filters={"attached_to_doctype": "Pet"}, pluck="attached_to_name", distinct=True
	):
		if not frappe.db.exists("Pet", name):
			continue
		remove_duplicate_photos(name)
		pet = frappe.get_doc("Pet", name)
		if pet.photo and not frappe.db.exists(
			"File", {"attached_to_doctype": "Pet", "attached_to_name": name, "file_url": pet.photo}
		):
			pet.photo = None
		ensure_profile_photo(pet)
