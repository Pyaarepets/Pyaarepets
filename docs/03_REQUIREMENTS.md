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
| FR-001 | Auth | Pet Parents sign up with an **email verified by a 6-digit OTP**, then give their name and mobile number. This is the only signup method (D-020; replaces the earlier mobile-OTP signup). | Must | Implemented (FEAT-001) | Founder, D-011 |
| FR-002 | Auth | Pet Parents log in with email + OTP. Mobile + OTP is shown as "coming soon". | Must | Email OTP implemented; mobile OTP pending (D-015) | Founder, D-020 |
| FR-003 | Auth | Users log in with email + password, using Frappe's built-in login | Must | Implemented | Founder, D-011 |
| FR-004 | Auth | Users log in with Google, using Frappe's built-in Social Login Key | Must | Implemented; not tested end to end (FEAT-003) | Founder, D-011 |
| FR-005 | Auth | Signup creates **Pet Parent** accounts only. The login page has a Pet Parent / Service Provider switch; Service Provider shows "coming soon". | Must | Implemented | Founder, D-019, D-021 |
| FR-006 | Profile | Users view and edit their profile: name, email, preferred language (English/Hindi/Gujarati), address, city, pincode | Must | Implemented | Founder ("signup and profile") |
| FR-007 | Profile | Users can add an email and set a password to enable email/password and Google login | Should | Implemented | Derived from FR-003/FR-004 |
| FR-008 | Services | The Surat pilot covers every service type | Must | Approved (D-017) | Founder |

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
