# Copyright (c) 2026, PyaarePets and Contributors
# See license.txt

import frappe
from frappe.tests import IntegrationTestCase

from pyaarepets.install import SERVICE_CATEGORIES, ensure_service_categories

# On IntegrationTestCase, the doctype test records and all
# link-field test record dependencies are recursively loaded
# Use these module variables to add/remove to/from that list
EXTRA_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]
IGNORE_TEST_RECORD_DEPENDENCIES = []  # eg. ["User"]


class IntegrationTestServiceCategory(IntegrationTestCase):
	"""
	Integration tests for ServiceCategory.
	Use this class for testing interactions between multiple components.
	"""

	def test_pilot_categories_seeded_idempotently(self):
		ensure_service_categories()
		ensure_service_categories()
		for name, _gu, evidence in SERVICE_CATEGORIES:
			doc = frappe.get_doc("Service Category", name)
			self.assertEqual(len([r for r in doc.evidence if r.is_mandatory]), len(evidence))

	def test_evidence_names_unique(self):
		doc = frappe.get_doc(
			{
				"doctype": "Service Category",
				"category_name": f"Test {frappe.generate_hash(length=4)}",
				"evidence": [{"evidence_name": "Owner identity"}, {"evidence_name": "owner identity "}],
			}
		)
		with self.assertRaises(frappe.ValidationError):
			doc.insert()
