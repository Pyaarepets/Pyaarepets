# 06 — DocType Catalog

| Field | Value |
|---|---|
| **Purpose** | Authoritative list of every Frappe DocType in the PyaarePets app: fields, naming, permissions, and controller logic |
| **Current status** | Empty. **No DocTypes exist yet.** |
| **Last updated** | 2026-11-29 |
| **Dependencies** | D-003 (Frappe confirmation), [Database Design](05_DATABASE_DESIGN.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) |
| **Owner** | Lead Frappe Developer (TBD) |

---

## 1. Purpose

Agents and developers must register every DocType here **in the same PR** that creates or modifies it.

## 2. Current Status

0 DocTypes implemented [VERIFIED 2026-11-29].

## 3. Module Index

| Module | Description | DocTypes | Status |
|---|---|---|---|
| TBD | TBD | — | Not started |

## 4. DocType Summary

| DocType | Module | Type (Normal / Child / Single / Submittable) | Naming | Status | Task ID |
|---|---|---|---|---|---|
| — | — | — | — | — | — |

## 5. DocType Entry Template

Copy this block for each DocType:

```markdown
### <DocType Name>

- **Module:** 
- **Type:** Normal | Child Table | Single | Submittable | Tree
- **Naming rule:** (for example `naming_series: PET-.YYYY.-.#####`, autoname field, hash)
- **Purpose:** 
- **Status:** Designed | Implemented | Tested
- **Task ID / PR:** 

| Fieldname | Label | Fieldtype | Options / Link | Reqd | Unique | Notes |
|---|---|---|---|---|---|---|

- **Permissions:** see 07_ROLES_AND_PERMISSIONS.md
- **Controller hooks:** validate / before_save / on_submit ...
- **Client script behaviour:** 
- **Reports / Dashboards:** 
- **Tests:** test_<doctype>.py status
```

## 6. Pending Decisions

- Module breakdown and initial DocTypes (after Phase 1 and D-003)
- Naming series conventions

## 7. Related Documents

[Database Design](05_DATABASE_DESIGN.md) · [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) · [API](08_API_DOCUMENTATION.md) · [Handbook §7](00_PROJECT_HANDBOOK.md)
