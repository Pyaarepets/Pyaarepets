# 06 — DocType Catalog

| Field | Value |
|---|---|
| **Purpose** | Authoritative list of every Frappe DocType in the PyaarePets app: fields, naming, permissions, and controller logic |
| **Current status** | Active. 1 DocType implemented (FEAT-001). |
| **Last updated** | 2026-11-29 |
| **Dependencies** | D-003 (Frappe), [Database Design](05_DATABASE_DESIGN.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) |
| **Owner** | Lead Frappe Developer (TBD) |

---

## 1. Purpose

Agents and developers must register every DocType here **in the same PR** that creates or modifies it.

## 2. Current Status

1 custom DocType: `PyaarePets Profile`. Standard Frappe DocTypes in use: `User`, `Role`, `Social Login Key` (Google, configured by an admin).

## 3. Module Index

| Module | App folder | Description | DocTypes | Status |
|---|---|---|---|---|
| PyaarePets | `backend/pyaarepets/pyaarepets/pyaarepets/` | Accounts and profiles (more to follow) | PyaarePets Profile | Implemented |

The module is named "PyaarePets" because "Accounts" would clash with ERPNext's Accounts module.

## 4. DocType Summary

| DocType | Module | Type | Naming | Status | Task ID |
|---|---|---|---|---|---|
| PyaarePets Profile | PyaarePets | Normal | Random hash (`autoname: hash`) | Implemented & tested | FEAT-001 |

## 5. DocType Details

### PyaarePets Profile

- **Purpose:** one profile per end user (Pet Parent or Service Provider), linked 1:1 to a Frappe `User`. It holds the OTP-verified mobile number and contact details.
- **Type:** Normal
- **Naming rule:** random hash. Sequential IDs are avoided so profile records can't be enumerated.
- **Created by:** `pyaarepets.services.accounts.create_account` during signup. End users cannot create profiles directly.
- **Status:** Implemented and tested (FEAT-001)

| Fieldname | Label | Fieldtype | Options | Reqd | Unique | Notes |
|---|---|---|---|---|---|---|
| user | User | Link | User | ✓ | ✓ | Read-only. Immutable after creation. |
| account_type | Account Type | Select | Pet Parent / Service Provider | ✓ | | Read-only. Immutable. Determines the role. |
| mobile_no | Mobile Number | Data | Phone | ✓ | ✓ | `+91XXXXXXXXXX`, OTP-verified. Immutable. |
| accepted_terms_on | Accepted Terms On | Datetime | | | | Set at signup. Immutable. |
| full_name | Full Name | Data | | ✓ | | 2–80 chars. Synced to User first/last name. |
| email | Email | Data | Email | | | Unique among profiles. Becomes the login email (User renamed). |
| preferred_language | Preferred Language | Select | English / Hindi / Gujarati | | | Default English |
| profile_image | Profile Image | Attach Image | | | | Upload UI not built yet (FEAT-005) |
| address | Address | Small Text | | | | Max 500 chars |
| city | City | Data | | | | Default "Surat" |
| pincode | Pincode | Data | | | | Indian 6-digit pincode (`^[1-9]\d{5}$`) |

- **Permissions:** System Manager has full access. Pet Parent and Service Provider can read and write **their own profile only**, enforced by the `has_permission` and `permission_query_conditions` hooks. There is no create or delete for end users. See [07](07_ROLES_AND_PERMISSIONS.md).
- **Controller (`validate`):** normalises the name, mobile and email; checks email uniqueness and the pincode; blocks changes to `user`, `mobile_no`, `account_type` and `accepted_terms_on`, except during the controlled email-rename flow.
- **Controller (`on_update`):** syncs `full_name` to the User's first, last and full name.
- **Tests:** `pyaarepets/tests/test_auth_profile.py` (TestProfile). Passed on 2026-11-29.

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

- Module breakdown for the next features (pets, services, bookings, providers)
- Naming series conventions for business documents

## 8. Related Documents

[Database Design](05_DATABASE_DESIGN.md) · [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) · [API](08_API_DOCUMENTATION.md) · [Handbook §7](00_PROJECT_HANDBOOK.md)
