"""Shared helpers for PyaarePets tests."""

import random

import frappe
from frappe.utils import add_days, today

from pyaarepets.services import accounts
from pyaarepets.services.guards import system_update

PASSWORD = "Test-pass-2026"


def random_mobile() -> str:
	return "+91" + random.choice("6789") + "".join(random.choices("0123456789", k=9))


def random_email(prefix: str = "pp") -> str:
	return f"{prefix}.{frappe.generate_hash(length=8)}@example.com"


def make_pet_parent(full_name: str = "Asha Patel", login: bool = False) -> str:
	"""Create a Pet Parent account and return the user; ``login`` switches to them."""
	frappe.set_user("Administrator")
	user = accounts.create_account(random_email(), full_name, accounts.ROLE_PET_PARENT, PASSWORD)
	if login:
		frappe.set_user(user)
	return user


def pet_parent_name(user: str) -> str:
	return frappe.db.get_value("Pet Parent", {"user": user}, "name")


def make_pet(user: str, **values) -> str:
	"""Create an active pet for ``user`` (as Administrator) and return its name."""
	current = frappe.session.user
	frappe.set_user("Administrator")
	pet = frappe.get_doc(
		{
			"doctype": "Pet",
			"pet_parent": pet_parent_name(user),
			"pet_name": "Milo",
			"species": "Dog",
			**values,
		}
	).insert()
	frappe.set_user(current)
	return pet.name


def make_record(pet: str, **values) -> str:
	current = frappe.session.user
	frappe.set_user("Administrator")
	record = frappe.get_doc(
		{
			"doctype": "Pet Health Record",
			"pet": pet,
			"record_type": "Vaccination",
			"title": "Rabies",
			"record_date": add_days(today(), -30),
			**values,
		}
	).insert()
	frappe.set_user(current)
	return record.name


def make_master(doctype: str, name: str, **values) -> str:
	"""Create a Breed or Service if missing."""
	if not frappe.db.exists(doctype, name):
		field = "breed_name" if doctype == "Breed" else "service_name"
		frappe.get_doc({"doctype": doctype, field: name, **values}).insert()
	return name


def make_provider(status: str = "Approved", category: str = "Grooming", **values) -> str:
	"""Create a Service Provider owned by a new business account, in ``status``, and return its name."""
	from pyaarepets.install import ensure_records

	current = frappe.session.user
	frappe.set_user("Administrator")
	ensure_records()
	service = make_master("Service", "Full groom", category="Grooming")
	user = accounts.create_account(
		random_email("sp"), "Kunal Desai", accounts.ROLE_SERVICE_PROVIDER, PASSWORD
	)
	doc = frappe.get_doc(
		{
			"doctype": "Service Provider",
			"business_name": "Paws & Claws Grooming",
			"categories": [{"service_category": category}],
			"user": user,
			"phone": "+919825000000",
			"area": "Adajan",
			"owner_name": "Kunal Desai",
			"description": "Gentle pet care.",
			"email": "hello@example.com",
			"city": "Surat",
			"state": "Gujarat",
			"pincode": "395009",
			"rates": [{"service": service, "amount": 450}],
			**values,
		}
	).insert()
	if status != "Draft":
		with system_update():
			doc.status = status
			doc.save()
	frappe.set_user(current)
	return doc.name
