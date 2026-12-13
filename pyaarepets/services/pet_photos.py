"""Pet photos: images attached to a Pet (Frappe File). One of them is the profile photo."""

import os

import frappe
from frappe import _
from frappe.core.doctype.file.utils import get_file_name
from frappe.utils import get_files_path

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
	return _use_as_profile(pet_doc, photo)


def reassign_profile_photo(doc, method=None):
	"""File on_trash: when a pet's profile photo is deleted, its oldest other photo takes over."""
	if doc.attached_to_doctype != "Pet" or not frappe.db.exists("Pet", doc.attached_to_name):
		return
	pet = frappe.get_doc("Pet", doc.attached_to_name)
	if pet.photo == doc.file_url and not _copies(doc):
		pet.photo = None
		ensure_profile_photo(pet, exclude=doc.name)


def ensure_profile_photo(pet, exclude: str | None = None) -> None:
	"""A pet with photos always has one of them as its profile photo; none left clears it."""
	if pet.photo:
		return
	oldest = frappe.get_all(
		"File",
		filters={"attached_to_doctype": "Pet", "attached_to_name": pet.name, "name": ("!=", exclude or "")},
		pluck="name",
		order_by="creation asc",
		limit=1,
	)
	if oldest:
		_use_as_profile(pet, frappe.get_doc("File", oldest[0]))
	else:
		pet.save()


def _use_as_profile(pet, photo) -> str:
	"""Public, and linked to the Pet's photo field so Frappe doesn't attach a copy of it on save."""
	_free_public_name(photo)
	frappe.db.set_value(
		"File",
		{"attached_to_doctype": "Pet", "attached_to_name": pet.name, "attached_to_field": "photo"},
		"attached_to_field",
		None,
	)
	photo.is_private = 0
	photo.attached_to_field = "photo"
	photo.save()
	pet.photo = photo.file_url
	pet.save()
	return pet.photo


def _free_public_name(photo) -> None:
	"""Frappe won't make a file public when public/files already has its name: move it there under a free name."""
	name = photo.file_url.rsplit("/", 1)[-1]
	if not photo.is_private or not os.path.exists(get_files_path(name)):
		return
	new_name = get_file_name(name)
	while os.path.exists(get_files_path(new_name)) or os.path.exists(
		get_files_path(new_name, is_private=True)
	):
		new_name = get_file_name(name)
	source, target = get_files_path(name, is_private=True), get_files_path(new_name)
	os.rename(source, target)
	frappe.db.after_rollback.add(lambda: os.rename(target, source))
	# Records of the same upload share the file, as when Frappe makes a file public itself.
	frappe.db.set_value(
		"File", {"file_url": photo.file_url}, {"file_url": f"/files/{new_name}", "is_private": 0}
	)
	photo.reload()


def _copies(doc) -> list[str]:
	"""Other File records of the same pet with the same file URL."""
	return frappe.get_all(
		"File",
		filters={
			"attached_to_doctype": "Pet",
			"attached_to_name": doc.attached_to_name,
			"file_url": doc.file_url,
			"name": ("!=", doc.name),
		},
		pluck="name",
	)


def remove_duplicate_photos(pet: str) -> None:
	"""Keep one File per photo URL (the oldest); older code let Frappe attach copies of the profile photo."""
	seen = set()
	for photo in frappe.get_all(
		"File",
		filters={"attached_to_doctype": "Pet", "attached_to_name": pet},
		fields=["name", "file_url"],
		order_by="creation asc",
	):
		if photo.file_url in seen:
			frappe.delete_doc("File", photo.name)
		seen.add(photo.file_url)
