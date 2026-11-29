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

2 accepted decisions (both stakeholder directives from the project brief), 3 pending.

## 3. Decision Statuses

`Proposed`, `Accepted`, `Rejected`, `Superseded by D-xxx`, `Deprecated`.

## 4. Decision Index

| ID | Title | Status | Date | Decided by |
|---|---|---|---|---|
| D-001 | Documentation in-repo is the single source of truth | Accepted | 2026-11-29 | Project stakeholder (brief) |
| D-002 | Existing Supabase app and production data are off-limits to development work and AI agents | Accepted | 2026-11-29 | Project stakeholder (brief) |
| D-003 | Use Frappe Framework as the application platform | **Proposed** | — | Pending |
| D-004 | Relationship to the existing Supabase app (replace / extend / coexist; migrate data?) | **Proposed** | — | Pending |
| D-005 | Hosting and environments | **Proposed** | — | Pending |

## 5. Decision Records

### D-001: Documentation is the single source of truth

- **Status:** Accepted (2026-11-29)
- **Context:** Multiple humans and AI agents will contribute. Shared, verified context prevents drift and false "done" claims.
- **Decision:** `README.md`, `CLAUDE.md`, `AGENTS.md`, and `docs/00–16` are authoritative. Every change updates the docs in the same PR. Unknowns are marked TBD.
- **Consequences:** Doc updates are part of the Definition of Done. Review overhead increases slightly.

### D-002: Supabase app and production data are off-limits

- **Status:** Accepted (2026-11-29)
- **Context:** A live Supabase app exists [STATED]. Accidental changes could harm users or data.
- **Decision:** No modification of the Supabase app. No production DB access. No deployments. No credential exposure. No direct pushes to `main`.
- **Consequences:** Any Supabase information must be supplied by a human as sanitised exports.

### D-003: Application platform (Proposed)

- **Context:** The brief references Frappe roles (DocTypes, Frappe developer).
- **Options:** Frappe Framework (with or without ERPNext); continue on Supabase; other.
- **Open questions:** Frappe version; ERPNext needed?; frontend approach.
- **Decision:** TBD.

### D-004: Relationship to the Supabase app (Proposed)

- **Options:** (a) full replacement with data migration, (b) Frappe as back-office alongside Supabase, (c) gradual migration.
- **Decision:** TBD.

### D-005: Hosting (Proposed)

- **Options:** Frappe Cloud, self-hosted (VPS/Docker), other.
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

D-003, D-004, D-005 (see above).

## 8. Related Documents

[System Architecture](04_SYSTEM_ARCHITECTURE.md) · [Product Vision](01_PRODUCT_VISION.md) · [Development Progress](13_DEVELOPMENT_PROGRESS.md)
