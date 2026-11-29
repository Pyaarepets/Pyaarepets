# 04 — System Architecture

| Field | Value |
|---|---|
| **Purpose** | Describes system components, technology stack, integrations, and boundaries |
| **Current status** | Active (partially decided). The core stack is **accepted**. Hosting, the Supabase relationship, and API authentication details are pending. **Nothing has been implemented.** |
| **Last updated** | 2026-11-29 |
| **Dependencies** | Accepted: D-003, D-006, D-007, D-008, D-009. Pending: D-004 (Supabase relationship), D-005 (hosting), D-010 (ERPNext modules), D-011 (API auth mechanism), D-012 (repository structure). |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document is the reference for how PyaarePets is built. Agents must check it before adding components, and must not contradict an accepted decision in the [Decision Log](15_DECISION_LOG.md).

## 2. Current Status

- **Accepted by the founder (2026-11-29):** Frappe + ERPNext backend; Next.js (React + TypeScript) web frontend; React Native + Expo mobile apps; a shared API layer consumed by both clients.
- **Implementation [VERIFIED 2026-11-29]:** none. No application code, services, infrastructure-as-code, or CI exist in the repository.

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
| PyaarePets web app (Next.js) | New web frontend | Not started | Accepted (D-007) |
| PyaarePets mobile apps (React Native + Expo) | New Android and iOS apps | Not started | Accepted (D-008) |

## 5. High-Level Architecture (accepted components; hosting is pending)

```
 Pet Parents · Providers · Provider Staff · Admins
        │                              │
┌───────▼──────────────┐     ┌────────▼─────────────────┐
│ Web app              │     │ Mobile apps              │
│ Next.js (React + TS) │     │ React Native + Expo      │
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
| Web frontend | **Next.js (React + TypeScript)**: premium, responsive, mobile-first | **Accepted** | D-007 |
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
| Next.js web | UI for Pet Parents, Pet Service Providers, Provider Staff, and Admin. No business rules that are not also enforced on the server. |
| React Native + Expo | Native Android and iOS UI for the same user roles. It does not reuse the web app as its mobile app. |
| API layer | The only path from clients to data. Consistent authentication, authorisation, validation, and role-based permissions for web and mobile. |

Whether inventory and analytics use ERPNext modules (for example Stock) or custom DocTypes is **TBD** (D-010).

## 8. Architecture Principles (accepted with D-009)

1. **API-first, client-agnostic:** every feature is exposed through APIs usable by both Next.js and React Native. There is no web-only server logic.
2. **One backend, one set of rules:** authentication, authorisation, validation, and role permissions live in Frappe and are identical for web and mobile.
3. **Server is authoritative:** client-side checks are only for user experience. Every rule is re-enforced on the server.
4. **Secure by default:** no `allow_guest` endpoints without a Decision Log entry. See [Security Guidelines](10_SECURITY_GUIDELINES.md).
5. **Separate clients:** the web app and the mobile apps are distinct codebases. Shared TypeScript types or API clients are allowed; how they are shared depends on D-012.

## 9. User Roles Served (detailed matrix in [07](07_ROLES_AND_PERMISSIONS.md))

Pet Parent · Pet Service Provider · Provider Staff · Admin.

## 10. Repository Structure

TBD (D-012). Options: a monorepo holding the Frappe app, Next.js, and Expo, or separate repositories. Currently only `/docs` and the root files exist.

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
- **D-011:** API authentication mechanism for web and mobile (Topic 14)
- **D-012:** Repository structure (monorepo or separate repositories)
- Frappe/ERPNext version
- Role of Frappe Desk (Topic 9)

## 13. Related Documents

[Decision Log](15_DECISION_LOG.md) · [Database Design](05_DATABASE_DESIGN.md) · [DocType Catalog](06_DOCTYPE_CATALOG.md) · [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) · [API](08_API_DOCUMENTATION.md) · [Deployment](12_DEPLOYMENT_GUIDE.md)
