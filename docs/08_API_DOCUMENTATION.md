# 08 — API Documentation

| Field | Value |
|---|---|
| **Purpose** | Documents every API endpoint exposed by PyaarePets: Frappe REST resources and whitelisted methods |
| **Current status** | Empty. **No APIs exist.** |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [DocType Catalog](06_DOCTYPE_CATALOG.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md), [Security](10_SECURITY_GUIDELINES.md) |
| **Owner** | Lead Frappe Developer (TBD) |

---

## 1. Purpose

Front-end clients, integrations, and agents use this document to find available endpoints without reading source code.

## 2. Current Status

0 endpoints implemented [VERIFIED 2026-11-29].

## 3. API Conventions (Frappe, applies after D-003)

- **Resource API:** `/api/resource/<DocType>` and `/api/resource/<DocType>/<name>` (CRUD, governed by DocType permissions).
- **Method API:** `/api/method/<dotted.path.to.function>` for functions decorated with `@frappe.whitelist()`.
- **Auth:** session cookie, or `Authorization: token <api_key>:<api_secret>`. OAuth is TBD.
- `allow_guest=True` is **forbidden** unless approved in the Decision Log.
- API versioning strategy: TBD.

## 4. Endpoint Registry

| Endpoint | Method | Auth | Roles | Purpose | Status | Task ID |
|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — |

## 5. Endpoint Entry Template

```markdown
### POST /api/method/<app>.api.<module>.<function>
- **Purpose:**
- **Auth / Roles:**
- **Request params:** name, type, required, description
- **Response:** example JSON (no real data)
- **Errors:**
- **Rate limits:**
- **Tests:**
```

## 6. External APIs Consumed

| Service | Purpose | Status |
|---|---|---|
| Supabase | TBD (D-004) | Pending |

## 7. Pending Decisions

- Public, mobile, or partner API requirements
- Authentication approach for mobile clients
- Versioning strategy

## 8. Related Documents

[DocType Catalog](06_DOCTYPE_CATALOG.md) · [Security](10_SECURITY_GUIDELINES.md) · [System Architecture](04_SYSTEM_ARCHITECTURE.md)
