"""Pet profile helpers. Pure Python (no Frappe import)."""

# What makes a profile "complete" (PP-04: record completeness, not a health score), in the order the
# hint lists missing items. Each entry: (key, label shown in the hint).
COMPLETENESS_ITEMS = (
	("photo", "a photo"),
	("breed", "the breed"),
	("date_of_birth", "a date of birth"),
	("sex", "the sex"),
	("microchip_id", "a microchip ID"),
	("Vaccination", "a vaccination record"),
	("Deworming", "a deworming record"),
	("Weight", "a weight record"),
)


def completeness(pet: dict, record_types: set[str]) -> tuple[int, list[str]]:
	"""Return (percent complete, labels of what is missing) for a pet and its record types."""

	def present(key: str) -> bool:
		if key[0].isupper():  # a health record type
			return key in record_types
		value = pet.get(key)
		return bool(value) and value != "Unknown"

	missing = [label for key, label in COMPLETENESS_ITEMS if not present(key)]
	done = len(COMPLETENESS_ITEMS) - len(missing)
	return round(100 * done / len(COMPLETENESS_ITEMS)), missing
