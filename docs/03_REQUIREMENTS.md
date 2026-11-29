# 03 — Requirements

| Field | Value |
|---|---|
| **Purpose** | Single list of functional and non-functional requirements, with IDs and priorities |
| **Current status** | Draft. Only the requirements stated in the project brief are recorded. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [Product Vision](01_PRODUCT_VISION.md), Phase 1 discovery |
| **Owner** | Product Owner (TBD) |

---

## 1. Purpose

Every feature built must trace back to a requirement ID here. Tracker tasks reference these IDs.

## 2. Current Status

No functional product requirements are known yet. The requirements below are **project and process constraints** stated in the brief.

## 3. Requirement Format

| Field | Description |
|---|---|
| ID | `FR-xxx` (functional), `NFR-xxx` (non-functional), `CR-xxx` (constraint) |
| Priority | `Must`, `Should`, `Could`, `Won't` (MoSCoW) |
| Status | `Proposed`, `Approved`, `Implemented`, `Verified`, `Rejected` |
| Source | Who requested it or where it came from |

## 4. Project Constraints [STATED]

| ID | Requirement | Priority | Status | Source |
|---|---|---|---|---|
| CR-001 | The existing Supabase app must not be modified. | Must | Approved | Brief |
| CR-002 | No access to production databases during development. | Must | Approved | Brief |
| CR-003 | No deployments without explicit authorisation. | Must | Approved | Brief |
| CR-004 | Credentials must never be exposed in code, docs, or logs. | Must | Approved | Brief |
| CR-005 | No direct pushes to `main`; all work happens on separate branches. | Must | Approved | Brief |
| CR-006 | Documentation is the single source of truth and is updated with every change. | Must | Approved | Brief |

## 5. Functional Requirements

| ID | Module | Requirement | Priority | Status | Source |
|---|---|---|---|---|---|
| FR-001 | TBD | TBD | TBD | Proposed | TBD |

*Candidate areas for discovery (illustrative only, **not** confirmed): pet profiles, owner accounts, appointments or bookings, health and vaccination records, products or orders, payments, notifications.*

## 6. Non-Functional Requirements

| ID | Category | Requirement | Priority | Status |
|---|---|---|---|---|
| NFR-001 | Performance | TBD | TBD | Proposed |
| NFR-002 | Availability | TBD | TBD | Proposed |
| NFR-003 | Security / privacy | Personal data protection per applicable law (jurisdiction TBD) | Must | Proposed |
| NFR-004 | Localization | Languages and currency TBD | TBD | Proposed |
| NFR-005 | Mobile support | TBD | TBD | Proposed |

## 7. Pending Decisions

- MVP feature list and priorities
- Applicable privacy regulation (depends on target market)
- Which existing Supabase app features must reach parity

## 8. Related Documents

[Product Vision](01_PRODUCT_VISION.md) · [Roadmap](02_PRODUCT_ROADMAP.md) · [DocType Catalog](06_DOCTYPE_CATALOG.md) · [Testing Strategy](11_TESTING_STRATEGY.md)
