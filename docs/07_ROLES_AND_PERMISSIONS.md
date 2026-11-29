# 07 — Roles and Permissions

| Field | Value |
|---|---|
| **Purpose** | Defines user roles and the DocType permission matrix |
| **Current status** | Draft. **No roles have been defined or implemented.** |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [Product Vision](01_PRODUCT_VISION.md) personas, [DocType Catalog](06_DOCTYPE_CATALOG.md), [Security](10_SECURITY_GUIDELINES.md) |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document is the single place to see who can do what. In Frappe, permissions are set per DocType per Role, optionally narrowed by User Permissions, permission levels, and `has_permission` / `permission_query_conditions` hooks.

## 2. Current Status

No custom roles exist [VERIFIED: no code]. The roles below are **placeholders** pending persona definition.

## 3. Roles

| Role | Description | Desk access | Status |
|---|---|---|---|
| System Manager | Frappe built-in super-admin | Yes | Built-in |
| Guest | Frappe built-in, unauthenticated | No | Built-in |
| TBD (for example PyaarePets Admin) | TBD | TBD | Proposed |
| TBD (for example Pet Owner) | TBD | TBD (likely portal only) | Proposed |
| TBD (for example Service Provider) | TBD | TBD | Proposed |

## 4. Permission Matrix

Legend: R = Read, W = Write, C = Create, D = Delete, S = Submit, X = Cancel, E = Export, P = Print, Sh = Share

| DocType | Role | Perms | User Permission restriction | Notes |
|---|---|---|---|---|
| — | — | — | — | — |

## 5. Rules

- Principle of least privilege.
- Every new DocType must add rows to the matrix above in the same PR.
- Record-level restrictions (for example "owners see only their own pets") must be documented here along with the mechanism used.
- Never grant `System Manager` to application end users.

## 6. Pending Decisions

- Final role list (depends on personas)
- Portal vs Desk access per role
- Authentication method (Frappe login, social login, OTP; migration of Supabase Auth users is TBD)

## 7. Related Documents

[DocType Catalog](06_DOCTYPE_CATALOG.md) · [Security](10_SECURITY_GUIDELINES.md) · [API](08_API_DOCUMENTATION.md)
