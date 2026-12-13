# 04 — System Architecture

| Field | Value |
|---|---|
| **Purpose** | Describes system components, technology stack, integrations, and boundaries |
| **Current status** | Active (partially decided). Core stack and auth methods accepted. Hosting and the Supabase relationship are pending. FEAT-001 is implemented locally; nothing is deployed. |
| **Last updated** | 2026-12-13 |
| **Dependencies** | Accepted: D-003, D-006–D-009, D-012, D-018–D-021. Provisional: D-013. React app in Frappe: D-022. Pending: D-004, D-005, D-010, D-015. |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document is the reference for how PyaarePets is built. Agents must check it before adding components, and must not contradict an accepted decision in the [Decision Log](15_DECISION_LOG.md).

## 2. Current Status

- **Accepted by the founder (2026-11-29):** Frappe + ERPNext backend; React + TypeScript web app served by Frappe (D-022; originally Next.js, D-007); React Native + Expo mobile apps; a shared API layer consumed by both clients.
- **Implementation [VERIFIED 2026-11-29]:** FEAT-001 (login, signup, profile) is implemented in the Frappe app at the repo root (`pyaarepets/`) and the React app in `frontend/` (served by Frappe, D-022), and tested locally on Frappe 16. Nothing is deployed. No CI or infrastructure-as-code yet.

## 3. Business Context [STATED by founder]

PyaarePets is a **two-sided pet-care platform**:

- **B2C:** pet parents discover and book pet-care services.
- **B2B:** service providers manage their businesses, teams, appointments, schedules, inventory, and analytics dashboards.

Rollout: **pilot in Surat, Gujarat** → the rest of Gujarat → other Indian states.

## 4. Known Systems

| System | Description | Status | Source |
|---|---|---|---|
| Existing Supabase app | Existing application outside this repo. Its features and location are TBD. | Live (assumed). **Off-limits.** Future pending D-004. | [STATED] |
| PyaarePets backend (Frappe + ERPNext) | New backend | Not started | Accepted (D-003, D-006) |
| PyaarePets web app (React in `frontend/`) | Website served by Frappe at pyaarepets.com | Pet Parent auth/profile built | Accepted (D-022) |
| PyaarePets mobile apps (React Native + Expo) | New Android and iOS apps | Not started | Accepted (D-008) |

## 5. High-Level Architecture (accepted components; hosting is pending)

```
 Pet Parents · Providers · Provider Staff · Admins
        │                              │
┌───────▼──────────────┐     ┌────────▼─────────────────┐
│ Web app              │     │ Mobile apps              │
│ React app (frontend/) │     │ React Native + Expo      │
│ responsive,          │     │ Android + iOS            │
│ mobile-first         │     │                          │
└───────┬──────────────┘     └────────┬─────────────────┘
        │        HTTPS · same APIs · same auth & roles
        └───────────────┬──────────────┘
           ┌────────────▼─────────────────────────────┐
           │ API layer                                │
           │ Frappe REST (/api/resource, /api/v2)     │
           │ + custom whitelisted secure endpoints    │
           ├──────────────────────────────────────────┤
           │ Frappe Framework + ERPNext               │
           │ + PyaarePets custom app                  │
           │ workflows · providers · appointments ·   │
           │ calendars · inventory · analytics · admin│
           ├──────────────────────────────────────────┤
           │ MariaDB · Redis · background workers     │
           └────────────┬─────────────────────────────┘
                        │ relationship TBD (D-004)
           ┌────────────▼─────────────────────────────┐
           │ Existing Supabase app: DO NOT MODIFY     │
           └──────────────────────────────────────────┘
```

## 6. Technology Stack

| Layer | Choice | Status | Decision |
|---|---|---|---|
| Backend framework | **Frappe Framework**. Version TBD; it must match the ERPNext version. | **Accepted** | D-003 |
| Business application | **ERPNext**, installed alongside the custom app. Which modules are used is TBD. | **Accepted** (modules pending) | D-006, D-010 |
| Custom backend app | PyaarePets Frappe app holding the marketplace DocTypes, APIs, and workflows. App name TBD. | Accepted (follows from D-003) | — |
| Server language | Python | Follows from Frappe | — |
| Database | MariaDB (Frappe/ERPNext default) | Follows from D-003/D-006; to be confirmed under Topic 14 | — |
| Cache / queue | Redis | Follows from Frappe | — |
| Web frontend | **React + TypeScript** SPA in `frontend/` (Doppio, `frappe-react-sdk`, React Router, Tailwind), built by `bench build`, served by Frappe | **Accepted** | D-022 |
| Phone (now) | The same SPA as an installable **PWA**: `frontend/public/manifest.json` + icons, service worker `pyaarepets/www/sw.js` served by Frappe at `/sw.js` (caches hashed build files only, offline page for navigations), registered in production builds by `src/lib/pwa.ts` | **Accepted** | D-052 |
| Mobile apps | **React Native + Expo** (Android + iOS) | **Accepted** | D-008 |
| Communication layer | **Frappe REST APIs + custom secure APIs**, shared by web and mobile | **Accepted** | D-009 |
| Not used as primary frontend | Frappe UI, Frappe Web Pages / Portal | **Accepted (excluded)** | D-007 |
| Frappe Desk | Role TBD (for example internal operations or system admin only). To be decided under Topic 9. | Pending | — |
| Hosting | TBD | Pending | D-005 |
| CI/CD | TBD | Pending | — |

## 7. Responsibilities by Layer [STATED by founder]

| Layer | Responsible for |
|---|---|
| Frappe + ERPNext | Business workflows, provider management, appointments, calendars, inventory, analytics, administration. Server-side validation and permissions are the **source of truth**. |
| React web app | UI for Pet Parents, Pet Service Providers, Provider Staff, and Admin. No business rules that are not also enforced on the server. |
| React Native + Expo | Native Android and iOS UI for the same user roles. It does not reuse the web app as its mobile app. |
| API layer | The only path from clients to data. Consistent authentication, authorisation, validation, and role-based permissions for web and mobile. |

Whether inventory and analytics use ERPNext modules (for example Stock) or custom DocTypes is **TBD** (D-010).

## 8. Architecture Principles (accepted with D-009)

1. **API-first, client-agnostic:** every feature is exposed through APIs usable by both the React web app and React Native. There is no web-only server logic.
2. **One backend, one set of rules:** authentication, authorisation, validation, and role permissions live in Frappe and are identical for web and mobile.
3. **Server is authoritative:** client-side checks are only for user experience. Every rule is re-enforced on the server.
4. **Secure by default:** no `allow_guest` endpoints without a Decision Log entry. See [Security Guidelines](10_SECURITY_GUIDELINES.md).
5. **Separate clients:** the web app and the mobile apps are distinct codebases. Shared TypeScript types or API clients are allowed; how they are shared depends on D-012.

## 9. User Roles Served (detailed matrix in [07](07_ROLES_AND_PERMISSIONS.md))

Pet Parent · Pet Service Provider · Provider Staff · Admin.

## 10. Repository Structure (D-012, provisional monorepo)

```
/pyproject.toml               Frappe app definition (must be at the repo root for Frappe Cloud)
/pyaarepets/                  Frappe app package (hooks.py, modules.txt, patches.txt)
  api/                        whitelisted endpoints (auth.py, profile.py)
  services/                   business logic (accounts, otp_service, signup_ticket, sms, session)
  utils/                      pure helpers (phone, otp), no Frappe import
  pyaarepets/doctype/         DocTypes (module "PyaarePets")
  tests/                      unit + integration tests
/frontend/                    React app (Doppio): src/pages, src/components, src/lib (frappe-react-sdk), e2e/
/package.json                 build scripts `bench build` runs (→ frontend build)
/mobile/                      Expo app (not created yet, FEAT-004)
/docs/                        documentation
```

## 10a. Authentication Architecture (D-020, D-022)

```
Browser ──► Frappe (pyaarepets.com) ── serves React page (www/frontend) + /api/method/*
             pages: /sign-in /signup /my-profile       pyaarepets.api.auth / .profile
                                                   Frappe login, logout, Google OAuth
Session = Frappe `sid` HttpOnly cookie (first-party via the proxy)
OTP state = Frappe Redis cache (HMAC only, TTL)
OTP delivery = Frappe sendmail via the Default Outgoing Email Account (e.g. Gmail)
Account = Frappe User (login, password, role "Pet Parent") + Pet Parent DocType (profile)
```

- **Signup:** `send_otp(email, purpose="signup")` → `verify_otp` returns a `signup_token` → `complete_signup(name, mobile)` creates the User and Pet Parent, then logs in.
- **Login:** Email OTP (`send_otp(purpose="login")` → `verify_otp` → session), email/password (Frappe `login`), Google (Frappe Social Login Key; existing accounts only). Mobile OTP: coming soon.

## 11. Integrations

| Integration | Purpose | Status |
|---|---|---|
| Supabase | TBD (separate, integrate, or migrate) | Pending D-004 |
| Payments | TBD | Unknown |
| Notifications (email, SMS, WhatsApp, push) | TBD. Push notifications will be needed for the mobile apps. | Unknown |
| Maps / location | TBD | Unknown |

## 12. Pending Decisions

- **D-004:** Relationship with the Supabase app (Topic 12)
- **D-005:** Hosting and infrastructure (Topic 13)
- **D-010:** Which ERPNext modules are used (Accounting/GST, CRM, HR, Inventory/Selling). The founder chose "not sure yet; decide per module".
- **D-015:** SMS gateway provider
- **D-013:** provisional, awaiting founder review
- Mobile auth transport (when Expo work starts)
- Frappe/ERPNext version
- Role of Frappe Desk (Topic 9)

## 13. Related Documents

[Decision Log](15_DECISION_LOG.md) · [Database Design](05_DATABASE_DESIGN.md) · [DocType Catalog](06_DOCTYPE_CATALOG.md) · [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) · [API](08_API_DOCUMENTATION.md) · [Deployment](12_DEPLOYMENT_GUIDE.md)
