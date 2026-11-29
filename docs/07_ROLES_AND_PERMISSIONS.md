# 07 — Roles and Permissions

| Field | Value |
|---|---|
| **Purpose** | Defines user roles and the DocType permission matrix |
| **Current status** | Active. 2 end-user roles implemented (FEAT-001). Provider Staff and Admin roles are not yet defined. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [Product Vision](01_PRODUCT_VISION.md), [DocType Catalog](06_DOCTYPE_CATALOG.md), [Security](10_SECURITY_GUIDELINES.md), D-009, D-011 |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document is the single place to see who can do what. In Frappe, permissions are set per DocType per Role, and are narrowed further with `has_permission` / `permission_query_conditions` hooks.

## 2. Current Status

`Pet Parent` and `Service Provider` roles are created on install and migrate by `pyaarepets.install.ensure_roles`. They have **no Desk access** (`desk_access = 0`), so their users are Frappe *Website Users*.

## 3. Roles

| Role | Description | Desk access | Assigned when | Status |
|---|---|---|---|---|
| System Manager | Frappe built-in super-admin | Yes | Manually | Built-in |
| Guest | Frappe built-in, unauthenticated | No | — | Built-in |
| Pet Parent | Pet owner who books services | No | Signup with account type "Pet Parent" | **Implemented** |
| Service Provider | Business offering pet-care services | No | Signup with account type "Service Provider" | **Implemented** |
| Provider Staff | Staff member of a provider business | TBD | TBD (Topic 6) | Not defined |
| PyaarePets Admin | Platform operations / verification | TBD | TBD (Topic 9) | Not defined |

## 4. Permission Matrix

Legend: R = Read, W = Write, C = Create, D = Delete

| DocType | Role | Perms | Record-level restriction | Mechanism |
|---|---|---|---|---|
| PyaarePets Profile | System Manager | R W C D + report/export/share | None | DocPerm |
| PyaarePets Profile | Pet Parent | R W | Own record only (`profile.user == session user`) | DocPerm + `has_permission` + `permission_query_conditions` (`pyaarepets/permissions.py`) |
| PyaarePets Profile | Service Provider | R W | Own record only | same |
| PyaarePets Profile | Guest | none | — | — |

Identity fields (`user`, `mobile_no`, `account_type`, `accepted_terms_on`) are immutable for everyone through normal saves; the controller enforces this.

## 5. Authentication Rules (D-011)

| Rule | Enforced by |
|---|---|
| Mobile OTP login works only for users with a PyaarePets Profile, which are Website Users. Staff or System Users can never log in by OTP, even if their mobile number matches. | `accounts.get_user_for_mobile` |
| Disabled users cannot log in by OTP | same |
| Signup is mobile + OTP only. Frappe website/OAuth self-signup is disabled. | `install.after_install` sets Website Settings → Disable Signup |
| Profile APIs require a logged-in user | `@frappe.whitelist()` (not guest) + `_require_login()` |

## 6. Rules

- Principle of least privilege.
- Every new DocType must add rows to the matrix above in the same PR.
- Never grant `System Manager` to application end users.

## 7. Pending Decisions

- Provider Staff role and how staff are linked to a provider (Topic 6)
- Admin and verification roles (Topic 9)
- Whether the internal team uses Frappe Desk (Topic 9)

## 8. Related Documents

[DocType Catalog](06_DOCTYPE_CATALOG.md) · [Security](10_SECURITY_GUIDELINES.md) · [API](08_API_DOCUMENTATION.md)
