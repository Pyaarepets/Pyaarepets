"""Digital passport: owner-controlled share links (PP-09, PP-10) and the public view (PUB-07).

The public endpoint is the only guest method here (reviewed like the OTP endpoints, D-013): it is
rate limited, looks links up by token hash only, and answers unknown, revoked and expired links
with the same neutral "unavailable" response.
"""

import io

import frappe
import pyqrcode
from frappe import _
from frappe.rate_limiter import rate_limit
from frappe.utils import date_diff, get_url, now_datetime, today

from pyaarepets.utils.passport import EXPIRY_CHOICES, expiry_from_choice, hash_token, looks_like_token

SHARE_FIELDS = (
	"share_photo",
	"share_age",
	"share_vaccinations",
	"share_deworming",
	"share_allergies",
	"share_microchip",
	"share_phone",
)
UNAVAILABLE = {"available": False}


def _active_share(pet: str):
	name = frappe.db.get_value("Pet Passport Share", {"pet": pet, "status": "Active"}, "name")
	share = frappe.get_doc("Pet Passport Share", name) if name else None
	return share if share and share.is_live else None


def _qr_svg(url: str) -> str:
	"""QR code for the link as inline SVG (pyqrcode ships with Frappe, used by its 2FA)."""
	buffer = io.BytesIO()
	pyqrcode.create(url).svg(buffer, scale=4, omithw=True, xmldecl=False, svgns=True)
	return buffer.getvalue().decode()


def _share_info(share) -> dict:
	url = get_url(f"/passport/{share.get_link_token()}")
	return {
		"name": share.name,
		"url": url,
		"qr_svg": _qr_svg(url),
		"expires_on": share.expires_on,
		"view_count": share.view_count or 0,
		"last_viewed_on": share.last_viewed_on,
		"created_on": share.creation,
		**{field: bool(share.get(field)) for field in SHARE_FIELDS},
	}


def _get_pet(pet: str, ptype: str = "read"):
	doc = frappe.get_doc("Pet", pet)
	doc.check_permission(ptype)
	return doc


@frappe.whitelist(methods=["GET"])
def get_passport(pet: str):
	"""The pet's live share link, or ``None`` (an expired or revoked link counts as none)."""
	_get_pet(pet)
	share = _active_share(pet)
	return _share_info(share) if share else None


@frappe.whitelist(methods=["POST"])
def create_passport_link(pet: str, expiry: str, **fields):
	"""Create a new link with the chosen fields. Any older link for this pet stops working."""
	_get_pet(pet, "write")
	if expiry not in EXPIRY_CHOICES:
		frappe.throw(_("Choose when the link expires."))
	share = frappe.get_doc(
		{
			"doctype": "Pet Passport Share",
			"pet": pet,
			"expires_on": expiry_from_choice(expiry, now_datetime()),
			**{field: int(bool(fields.get(field))) for field in SHARE_FIELDS},
		}
	).insert()
	return _share_info(share)


@frappe.whitelist(methods=["POST"])
def revoke_passport_link(pet: str):
	_get_pet(pet, "write")
	for name in frappe.get_all("Pet Passport Share", filters={"pet": pet, "status": "Active"}, pluck="name"):
		frappe.get_doc("Pet Passport Share", name).revoke()
	return {"ok": True}


@frappe.whitelist(allow_guest=True, methods=["GET"])  # nosemgrep: guest-whitelisted-method
@rate_limit(limit=30, seconds=60)
def get_public_passport(token: str):
	"""Public, read-only passport view: only the fields the owner chose, nothing else."""
	if not looks_like_token(token):
		return UNAVAILABLE
	name = frappe.db.get_value("Pet Passport Share", {"token_hash": hash_token(token)}, "name")
	share = frappe.get_doc("Pet Passport Share", name) if name else None
	if not share or not share.is_live:
		return UNAVAILABLE

	share.record_view()
	pet = frappe.get_doc("Pet", share.pet)
	view = {
		"available": True,
		"pet_name": pet.pet_name,
		"species": pet.species,
		"breed": pet.breed,
		"sex": pet.sex,
		"expires_on": share.expires_on,
		"photo": None,
		"age_days": None,
		"records": [],
	}
	if share.share_photo and pet.photo and not pet.photo.startswith("/private/"):
		view["photo"] = pet.photo
	if share.share_age and pet.date_of_birth:
		view["age_days"] = date_diff(today(), pet.date_of_birth)
	if share.share_microchip:
		view["microchip_id"] = pet.microchip_id
	if share.share_phone:
		view["owner_phone"] = frappe.db.get_value("Pet Parent", pet.pet_parent, "mobile_no")

	record_types = [
		record_type
		for field, record_type in (
			("share_vaccinations", "Vaccination"),
			("share_deworming", "Deworming"),
			("share_allergies", "Allergy / Condition"),
		)
		if share.get(field)
	]
	if record_types:
		view["records"] = frappe.get_all(
			"Pet Health Record",
			filters={"pet": pet.name, "record_type": ("in", record_types)},
			fields=["record_type", "title", "record_date", "next_due_date", "condition_status"],
			order_by="record_date desc",
		)
	return view
