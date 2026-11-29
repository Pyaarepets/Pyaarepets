# 04 — System Architecture

| Field | Value |
|---|---|
| **Purpose** | Describes system components, technology stack, integrations, and boundaries |
| **Current status** | Draft. **No architecture has been implemented.** The target stack is pending confirmation. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | Decisions D-003 (stack), D-004 (Supabase relationship), D-005 (hosting) |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document is the reference for how PyaarePets is built. Agents must check it before adding components.

## 2. Current Status [VERIFIED 2026-11-29]

- No application code, services, infrastructure-as-code, or CI configuration exists in the repository.
- Everything below is either **[STATED]** context or a **proposed** structure awaiting decision.

## 3. Known Systems

| System | Description | Status | Source |
|---|---|---|---|
| Existing Supabase app | Existing application (Postgres, Auth, Storage, and so on). Its features and location are TBD. | Live (assumed); **off-limits** | [STATED] |
| PyaarePets Frappe app | New application in this repository | Not started | [STATED] |

## 4. Proposed High-Level Architecture (pending D-003, D-004, D-005)

```
            ┌─────────────────────────┐
 Users ───▶ │ Web / Mobile clients    │  (TBD: Frappe Desk, portal pages,
            └──────────┬──────────────┘   SPA, or mobile app)
                       │ HTTPS
            ┌──────────▼──────────────┐
            │ Frappe Bench            │
            │  ├─ frappe (framework)  │
            │  └─ pyaarepets (app)    │  ← this repo (app name TBD)
            ├─────────────────────────┤
            │ MariaDB │ Redis │ Workers│
            └──────────┬──────────────┘
                       │  integration / migration strategy TBD (D-004)
            ┌──────────▼──────────────┐
            │ Existing Supabase app   │  READ-ONLY / DO NOT MODIFY
            └─────────────────────────┘
```

This diagram reflects a standard Frappe deployment topology. It is **not** an accepted decision.

## 5. Technology Stack

| Layer | Choice | Status |
|---|---|---|
| Framework | Frappe Framework. Version TBD (for example v15). | Proposed (D-003) |
| Language | Python (server), JavaScript (client) | Follows from Frappe |
| Database | MariaDB (Frappe default) | Proposed |
| Cache / queue | Redis | Follows from Frappe |
| ERPNext or other Frappe apps | TBD | Pending |
| Frontend | TBD (Desk, Web Forms, Frappe UI/Vue, or other) | Pending |
| Mobile | TBD | Pending |
| Hosting | TBD (Frappe Cloud, self-hosted, or other) | Pending (D-005) |
| CI/CD | TBD (GitHub Actions likely) | Pending |

## 6. Repository Structure (proposed, not yet created)

```
/                     README, CLAUDE.md, AGENTS.md
/docs/                project documentation (this set)
/<app_name>/          Frappe app package (created when D-003 is accepted)
  /<app_name>/<module>/doctype/...
  hooks.py, patches.txt
/.github/workflows/   CI (TBD)
```

## 7. Integrations

| Integration | Purpose | Status |
|---|---|---|
| Supabase | TBD (data migration, sync, or none) | Pending D-004 |
| Payments | TBD | Unknown |
| Notifications (email, SMS, WhatsApp) | TBD | Unknown |

## 8. Pending Decisions

- D-003: Confirm Frappe, its version, and add-on apps
- D-004: Relationship with the Supabase app
- D-005: Hosting and environments
- Frontend approach

## 9. Related Documents

[Database Design](05_DATABASE_DESIGN.md) · [DocType Catalog](06_DOCTYPE_CATALOG.md) · [API](08_API_DOCUMENTATION.md) · [Deployment](12_DEPLOYMENT_GUIDE.md) · [Decision Log](15_DECISION_LOG.md)
