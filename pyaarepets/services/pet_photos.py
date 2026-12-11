"""Pet photos: images attached to a Pet (Frappe File). One of them is the profile photo."""

import frappe
from frappe import _

MAX_PHOTOS = 10
IMAGE_EXTENSIONS = ("jpg", "jpeg", "png", "webp")


def validate_pet_photo(doc, method=None):
	"""File before_insert: a Pet takes up to MAX_PHOTOS images and nothing else."""
	if doc.attached_to_doctype != "Pet" or not doc.attached_to_name:
		return
	extension = (doc.file_name or doc.file_url or "").rsplit(".", 1)[-1].lower()
	if extension not in IMAGE_EXTENSIONS:
		frappe.throw(_("Add a JPG, PNG or WebP photo."), title=_("Not a photo"))
	if (
		frappe.db.count("File", {"attached_to_doctype": "Pet", "attached_to_name": doc.attached_to_name})
		>= MAX_PHOTOS
	):
		frappe.throw(
			_("A pet can have up to {0} photos. Delete one to add another.").format(MAX_PHOTOS),
			title=_("Too many photos"),
		)


def set_profile_photo(pet: str, file: str) -> str:
	"""Make one of the pet's photos its profile photo; it becomes public so passport links can show it."""
	pet_doc = frappe.get_doc("Pet", pet)
	pet_doc.check_permission("write")
	photo = frappe.get_doc("File", file)
	if (photo.attached_to_doctype, photo.attached_to_name) != ("Pet", pet):
		frappe.throw(_("This photo isn't one of {0}'s photos.").format(pet_doc.pet_name))
	if photo.is_private:
		photo.is_private = 0
		photo.save()
	pet_doc.photo = photo.file_url
	pet_doc.save()
	return pet_doc.photo
