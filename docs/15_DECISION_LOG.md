# 15 — Decision Log

| Field | Value |
|---|---|
| **Purpose** | Records significant product and technical decisions (ADR-style), including pending ones |
| **Current status** | Active |
| **Last updated** | 2026-11-29 |
| **Dependencies** | All docs |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document preserves *why* things are the way they are. Agents must not reverse an `Accepted` decision without adding a new entry that supersedes it.

## 2. Current Status

7 accepted, 5 pending. The founder decision session is in progress; Topics 1–4 of 17 are complete.

## 3. Decision Statuses

`Proposed`, `Accepted`, `Rejected`, `Superseded by D-xxx`, `Deprecated`.

## 4. Decision Index

| ID | Title | Status | Date | Decided by |
|---|---|---|---|---|
| D-001 | Documentation in-repo is the single source of truth | Accepted | 2026-11-29 | Founder (brief) |
| D-002 | Existing Supabase app and production data are off-limits to development work and AI agents | Accepted | 2026-11-29 | Founder (brief) |
| D-003 | Frappe Framework is the backend | **Accepted** | 2026-11-29 | Founder |
| D-004 | Future of the existing Supabase app (separate / integrate / migrate) | Proposed | — | Pending (Topic 12) |
| D-005 | Hosting and infrastructure | Proposed | — | Pending (Topic 13) |
| D-006 | ERPNext is installed alongside Frappe | **Accepted** | 2026-11-29 | Founder |
| D-007 | Web frontend: Next.js (React + TypeScript) | **Accepted** | 2026-11-29 | Founder |
| D-008 | Mobile apps: React Native + Expo (Android + iOS) | **Accepted** | 2026-11-29 | Founder |
| D-009 | Shared API layer and consistent auth/permissions across web and mobile | **Accepted** | 2026-11-29 | Founder |
| D-010 | Which ERPNext modules are used | Proposed | — | Pending; decide per module |
| D-011 | API authentication mechanism (web and mobile) | Proposed | — | Pending (Topic 14) |
| D-012 | Repository structure (monorepo vs separate repos) | Proposed | — | Pending |

## 5. Decision Records

### D-001: Documentation is the single source of truth

- **Status:** Accepted (2026-11-29)
- **Context:** Multiple humans and AI agents will contribute. Shared, verified context prevents drift and false "done" claims.
- **Decision:** `README.md`, `CLAUDE.md`, `AGENTS.md`, and `docs/` are authoritative. Every change updates the docs in the same PR. Unknowns are marked TBD.
- **Consequences:** Doc updates are part of the Definition of Done.

### D-002: Supabase app and production data are off-limits

- **Status:** Accepted (2026-11-29)
- **Context:** A live Supabase app exists [STATED]. Accidental changes could harm users or data.
- **Decision:** No modification of the Supabase app. No production DB access. No deployments. No credential exposure. No direct pushes to `main`.
- **Consequences:** Any Supabase information must be supplied by a human as sanitised exports.

### D-003: Frappe Framework is the backend

- **Status:** Accepted (2026-11-29), by the founder in the decision session (Topic 1)
- **Context:** The platform needs data models, workflows, roles and permissions, an admin capability, and APIs for multiple clients.
- **Options considered:** Frappe Framework; continue on Supabase; other frameworks (for example Django or Node.js).
- **Decision:** Frappe Framework is the backend technology for PyaarePets.
- **CTO notes given at decision time:** strong built-in roles, permissions, admin, and APIs. Trade-off: smaller hiring pool for Frappe skills.
- **Open items:** Frappe version (it must be compatible with ERPNext).
- **Consequences:** Backend logic is built as a custom Frappe app. The DocType Catalog and permission matrix become the core design artefacts.

### D-004: Future of the Supabase app (Proposed)

- **Options:** (a) keep separate, (b) integrate, (c) migrate data and retire it.
- **Decision:** TBD (Topic 12).

### D-005: Hosting (Proposed)

- **Options:** Frappe Cloud, self-hosted (VPS/Docker), other.
- **Decision:** TBD (Topic 13).

### D-006: ERPNext is installed alongside Frappe

- **Status:** Accepted (2026-11-29), by the founder (Topic 2)
- **Context:** Provider businesses need operational capabilities (for example inventory, accounting, teams) that ERPNext already provides.
- **Options considered:** Frappe only (the CTO's recommendation for a lighter start); Frappe + ERPNext.
- **Decision:** Use **Frappe + ERPNext**. The founder chose this over the Frappe-only recommendation.
- **Consequences:** Heavier installation and upgrade path. Frappe and ERPNext versions must be kept in lockstep. Custom marketplace features remain in the PyaarePets custom app; ERPNext core is not modified.
- **Open item:** module selection → D-010.

### D-007: Web frontend is Next.js (React + TypeScript)

- **Status:** Accepted (2026-11-29), by the founder (Topic 3)
- **Context:** A premium, customer-facing web experience is needed. SEO matters for local discovery.
- **Options considered:** Next.js; plain React SPA; Frappe UI (Vue); Frappe Web Pages / Portal.
- **Decision:**
  - Use **Next.js with React + TypeScript** for the web application.
  - Build it premium, responsive, and mobile-first.
  - It serves Pet Parents, Pet Service Providers, Provider Staff, and Admin roles.
  - It integrates with Frappe + ERPNext only through secure APIs.
  - **Frappe UI and Frappe Web Pages are not used as the primary frontend.**
- **Consequences:** A separate frontend codebase that must stay in sync with backend API contracts. The role of Frappe Desk (for example internal operations) is still to be decided (Topic 9).

### D-008: Mobile apps are React Native + Expo

- **Status:** Accepted (2026-11-29), by the founder (Topic 4)
- **Decision:** Build dedicated **Android and iOS apps with React Native + Expo**. They reuse the same Frappe backend, business logic, authentication, and APIs. **The web frontend will not be repurposed as the mobile app.**
- **Consequences:** A third codebase. App store accounts and a release process are needed (Topic 17). React and TypeScript skills are shared with the web app.

### D-009: Shared API layer and consistent security across clients

- **Status:** Accepted (2026-11-29), by the founder (as part of Topics 3–4)
- **Decision:**
  - Frappe REST APIs plus custom secure APIs form the single communication layer.
  - APIs are designed so that both Next.js and React Native can consume them.
  - Authentication, authorisation, validation, and role-based permissions are consistent across web and mobile, and are enforced server-side.
- **Consequences:** API design is a first-class deliverable, documented in [08_API_DOCUMENTATION](08_API_DOCUMENTATION.md). The concrete authentication mechanism is pending (D-011).

### D-010: ERPNext module selection (Proposed)

- **Candidates:** Accounting & GST invoicing, CRM, HR/Employees, Inventory/Selling.
- **Founder position (2026-11-29):** "Not sure yet". Decide module by module later. The founder has stated that inventory is a backend responsibility; whether it uses ERPNext Stock or custom DocTypes is TBD.
- **CTO recommendation given:** start with Accounting & GST invoicing and enable the others as needed.

### D-011: API authentication mechanism (Proposed)

- **Options (to discuss under Topic 14):** Frappe token (API key/secret), session cookies for web, OAuth 2.0, OTP-based login.
- **Decision:** TBD.

### D-012: Repository structure (Proposed)

- **Options:** a single monorepo (Frappe app + Next.js + Expo), or separate repositories per codebase.
- **Decision:** TBD.

## 6. Template

```markdown
### D-xxx: <Title>
- **Status:** Proposed | Accepted | ...  (date)
- **Context:**
- **Options considered:**
- **Decision:**
- **Consequences:**
- **Related tasks / PRs:**
```

## 7. Pending Decisions

D-004, D-005, D-010, D-011, D-012, plus founder session Topics 5–17.

## 8. Related Documents

[System Architecture](04_SYSTEM_ARCHITECTURE.md) · [Product Vision](01_PRODUCT_VISION.md) · [Development Progress](13_DEVELOPMENT_PROGRESS.md)
