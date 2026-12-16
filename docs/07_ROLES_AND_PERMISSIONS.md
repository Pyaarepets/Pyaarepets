# 07 — Roles and Permissions

| Field | Value |
|---|---|
| **Purpose** | Defines user roles and the DocType permission matrix |
| **Current status** | Active. `Pet Parent` role implemented. Service Provider, Provider Staff and Admin roles are not yet defined. |
| **Last updated** | 2026-12-16 |
| **Dependencies** | [DocType Catalog](06_DOCTYPE_CATALOG.md), [Security](10_SECURITY_GUIDELINES.md), D-009, D-019, D-020 |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document is the single place to see who can do what. In Frappe, permissions are set per DocType per Role, and narrowed with `has_permission` / `permission_query_conditions` hooks.

## 2. Current Status

`Pet Parent` is created on install and migrate by `pyaarepets.install.ensure_roles`, with **no Desk access**, so Pet Parents are Frappe *Website Users*. Signup no longer offers "Service Provider" (D-019). A `Service Provider` role may still exist on older sites from the earlier build; it is unused.

## 3. Roles

| Role | Description | Desk access | Assigned when | Status |
|---|---|---|---|---|
| System Manager | Frappe built-in super-admin | Yes | Manually | Built-in |
| Guest | Frappe built-in, unauthenticated | No | — | Built-in |
| Pet Parent | Pet owner who books services | No | Email-OTP signup | **Implemented** |
| Service Provider (and staff) | Pet-care business, with its own DocType | TBD | TBD (Topic 6) | Not built; login shows "coming soon" |
| PyaarePets Admin | Platform operations / verification | TBD | TBD (Topic 9) | Not defined |

### Roles added in FEAT-013

| Role | Type | Who | Notes |
|---|---|---|---|
| Service Provider | Website user (no Desk) | Business owners | Added to the user when they start a business application. |
| Verifier | Desk | PyaarePets verification team | Reads/updates Service Provider and makes decisions; reads Service Category. |
| Support Team | Desk (ERPNext standard) | Support agents | Works ERPNext Issues; read-only on Service Provider; never sees pet records. |
| System Manager | Desk (Frappe standard) | Super admins | Everything. |

DocPerms (pinned by `test_platform.TestDocPerms`): Pet Parent: Pet Parent rwc. Pet / Pet Health Record / Pet Reminder / Pet Passport Share: Pet Parent rwcd. Breed, Service: Pet Parent, Service Provider and Verifier read. Service Category: Verifier read. Service Provider: Verifier rw, Support Team r, Service Provider rwc. Service Enquiry: Pet Parent rwc, Service Provider rw, plus permlevel 1 (internal note) for Service Provider and System Manager. Chat: Pet Parent read+create, Service Provider read, System Manager rwcd plus permlevel 1 (report reason and note). Push Subscription: Pet Parent and Service Provider read+create, own rows only (`push_subscription_has_permission` / `_query_conditions`). Web Push Settings: System Manager read only. Chat Message: Pet Parent and Service Provider read+create (no write or delete: messages can't be edited). Both are narrowed to the chat's two participants by `chat_has_permission` / `chat_message_has_permission` and their query conditions. ERPNext Issue: Pet Parent and Service Provider read+create (Custom DocPerm added on install), narrowed to their own cases.
Status, verification and decision fields are guarded in the controllers, so write permission never lets a user change them. `ignore_permissions` is used in only two places: creating the User at sign-up (a visitor has no permissions yet) and adding the Service Provider role for "List your business" (users can't edit their own roles).
Record-level hooks (`pyaarepets/permissions.py`) limit every user to their own records: pet data by `pet_parent`, a business by `user`, enquiries to the sending parent and the receiving provider.

## 4. Permission Matrix

Legend: R = Read, W = Write, C = Create, D = Delete

| DocType | Role | Perms | Record-level restriction | Mechanism |
|---|---|---|---|---|
| Pet Parent | System Manager | R W C D + report/export/share | None | DocPerm |
| Pet Parent | Pet Parent | R W | Own record only (`pet_parent.user == session user`) | DocPerm + `has_permission` + `permission_query_conditions` (`pyaarepets/permissions.py`) |
| Pet Parent | Guest | none | — | — |

System fields (`user`, `email`, `email_verified`, `mobile_verified`, `accepted_terms_on`) cannot be changed through normal saves; the controller enforces this.

## 5. Authentication Rules (D-020)

| Rule | Enforced by |
|---|---|
| Email-OTP login only works for users with a Pet Parent record. Staff and System Users can never log in this way. | `accounts.get_pet_parent_user` |
| Disabled users cannot get or use a code | same |
| Signup is email + OTP only. Frappe website/OAuth self-signup is disabled. | `install.after_install` (Website Settings → Disable Signup) |
| Passwords are stored on the standard Frappe User (set at sign-up, changed only via Forgot password) | `accounts.create_account`, Frappe `update_password` |
| Profile APIs require a logged-in Pet Parent | `@frappe.whitelist()` (not guest) + `_require_login()` + Pet Parent lookup |

**Desk app (D-063):** the PyaarePets icon on the Apps screen shows for System Manager, Verifier and Support Team (`has_app_permission`); its sidebar lists only pages the role can open.

**Admin workspace (D-050, D-061):** the "PyaarePets Admin" Workspace (roles: System Manager) groups its Number Cards and chart into 5 sections. `admin_dashboard_has_permission` (hooked on Dashboard, Number Card, Dashboard Chart) denies everyone else the cards and chart of this app's modules and leaves other apps' to Frappe. "Reported Chats" counts blocked chats (D-055).

## 6. Rules

- Principle of least privilege.
- Every new DocType must add rows to the matrix above in the same PR.
- Never grant `System Manager` to application end users.

## 7. Pending Decisions

- Service Provider DocType, roles and staff linking (Topic 6)
- Admin and verification roles (Topic 9)

## 8. Related Documents

[DocType Catalog](06_DOCTYPE_CATALOG.md) · [Security](10_SECURITY_GUIDELINES.md) · [API](08_API_DOCUMENTATION.md)
