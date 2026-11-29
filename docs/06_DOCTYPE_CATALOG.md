# 06 — DocType Catalog

| Field | Value |
|---|---|
| **Purpose** | Authoritative list of every Frappe DocType in the PyaarePets app: fields, naming, permissions, and controller logic |
| **Current status** | Active. 1 DocType: **Pet Parent** (FEAT-009). Built and tested on Frappe 16. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | D-003, D-018 (Frappe 16), D-019 (Pet Parent), [Database Design](05_DATABASE_DESIGN.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) |
| **Owner** | Lead Frappe Developer (TBD) |

---

## 1. Purpose

Agents and developers must register every DocType here **in the same PR** that creates or modifies it.

## 2. Current Status

- 1 custom DocType: `Pet Parent`.
- Standard Frappe DocTypes in use: `User` (login and password), `Role`, `Language` (preferred language), `Email Account` (Default Outgoing, sends OTP emails), `Social Login Key` (Google).
- **Removed:** `PyaarePets Profile`, replaced by `Pet Parent` (D-019). Patch `pyaarepets.patches.v0_2.migrate_pyaarepets_profile_to_pet_parent` copies its rows and deletes it.
- **Service Providers** will get their own, separately named DocType later. They are not part of Pet Parent.

## 3. Module Index

| Module | App folder | Description | DocTypes | Status |
|---|---|---|---|---|
| PyaarePets | `pyaarepets/pyaarepets/` | Pet Parent accounts (more to follow) | Pet Parent | Implemented |

## 4. DocType Summary

| DocType | Module | Type | Naming | Status | Task ID |
|---|---|---|---|---|---|
| Pet Parent | PyaarePets | Normal | `PP-.YYYY.-.#####`, e.g. `PP-2026-00001` | Implemented & tested (Frappe 16) | FEAT-009 |

## 5. DocType Details

### Pet Parent

- **Purpose:** the B2C customer record. One Pet Parent per Frappe **User**. Login, password and roles stay on the standard `User` (Frappe default). Pet Parent holds the profile data.
- **Created by:** `pyaarepets.services.accounts.create_pet_parent` at the end of email-OTP signup. Pet Parents cannot create or delete records.
- **Settings:** title field `full_name` (shown in links), search fields `full_name, email, mobile_no`, image field `profile_image`, track changes on, sorted by creation.

| Fieldname | Label | Fieldtype | Options | Reqd | Unique | Notes |
|---|---|---|---|---|---|---|
| full_name | Full Name | Data | | ✓ | | Title. 2–80 chars; synced to User first/last name. |
| user | User | Link | User | ✓ | ✓ | Read-only, set once. |
| preferred_language | Preferred Language | Link | Language | | | Default `en`. UI offers `en`, `hi`, `gu`. |
| profile_image | Profile Image | Attach Image | | | | Hidden until upload UI exists (FEAT-005) |
| email | Email | Data | Email | ✓ | ✓ | Login email, **verified by OTP** at signup. Read-only, set once. |
| email_verified | Email Verified | Check | | | | System-set (1 at signup) |
| mobile_no | Mobile Number | Data | Phone | ✓ | ✓ | `+91XXXXXXXXXX`. Editable by the Pet Parent. |
| mobile_verified | Mobile Verified | Check | | | | System-set. 0 until mobile OTP exists ("coming soon"). Reset to 0 when the number changes. |
| address | Address | Small Text | | | | Max 500 chars |
| city | City | Data | | | | Default "Surat" |
| pincode | Pincode | Data | | | | `^[1-9]\d{5}$` |
| accepted_terms_on | Accepted Terms On | Datetime | | | | Set at signup |

- **Permissions:** System Manager full access. Role `Pet Parent` has read and write on **its own record only**, via `has_permission` and `permission_query_conditions` hooks. No create or delete. See [07](07_ROLES_AND_PERMISSIONS.md).
- **Controller (`pet_parent.py`, typed per Frappe 16 conventions):**
  - `validate`: normalises name, email, mobile and address; mobile number must be a valid Indian number and unique (`UniqueValidationError`); 6-digit pincode.
  - System fields (`user`, `email`, `email_verified`, `mobile_verified`, `accepted_terms_on`) cannot be changed except by system code (`frappe.flags.pyaarepets_system_update`).
  - `on_update`: syncs `full_name` to the User.
- **Tests:** `pyaarepets/pyaarepets/doctype/pet_parent/test_pet_parent.py` (`IntegrationTestCase`), plus API tests in `pyaarepets/tests/`. Passed on Frappe 16.61 on 2026-11-29.

## 6. DocType Entry Template

```markdown
### <DocType Name>
- **Module:** 
- **Type:** Normal | Child Table | Single | Submittable | Tree
- **Naming rule:** 
- **Purpose:** 
- **Status:** Designed | Implemented | Tested
- **Task ID / PR:** 

| Fieldname | Label | Fieldtype | Options / Link | Reqd | Unique | Notes |
|---|---|---|---|---|---|---|

- **Permissions:** 
- **Controller hooks:** 
- **Tests:** 
```

## 7. Pending Decisions

- Service Provider DocType name and design (separate from Pet Parent)
- Pets, bookings and services DocTypes (after the blueprint is approved)

## 8. Related Documents

[Database Design](05_DATABASE_DESIGN.md) · [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) · [API](08_API_DOCUMENTATION.md) · [Handbook §7](00_PROJECT_HANDBOOK.md)
