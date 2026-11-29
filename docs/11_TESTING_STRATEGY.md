# 11 — Testing Strategy

| Field | Value |
|---|---|
| **Purpose** | Defines test levels and tooling, and how test results are recorded |
| **Current status** | Draft. **No tests or test infrastructure exist.** |
| **Last updated** | 2026-11-29 |
| **Dependencies** | D-003 (stack), [Requirements](03_REQUIREMENTS.md), [Development Progress](13_DEVELOPMENT_PROGRESS.md) |
| **Owner** | QA (TBD) |

---

## 1. Purpose

This document makes sure every feature is verified, and that recorded test results are real.

## 2. Current Status

0 tests exist and 0 test runs have been recorded [VERIFIED 2026-11-29]. No CI.

## 3. Test Levels (proposed, for Frappe)

| Level | Tool | Scope | Status |
|---|---|---|---|
| Unit / integration | `bench --site <test-site> run-tests --app <app>` (`FrappeTestCase`) | DocType controllers, whitelisted methods | Not set up |
| UI / end-to-end | TBD (Cypress or Playwright) | Critical user flows | Not set up |
| API | TBD | `/api/resource`, `/api/method` contracts | Not set up |
| Migration tests | TBD | Supabase → Frappe data transforms on sanitised data | Only if D-004 requires |
| Manual / UAT | Checklist | Acceptance by the Product Owner | Not set up |

## 4. Rules

- Tests run on a **dedicated test site** with synthetic data. Never against production.
- Each requirement (`FR-xxx`) maps to at least one test case.
- **Record only actual results.** If tests were not run, record `Not Run`. Never record an assumed pass.
- CI (TBD) must pass before merge, once it exists.
- Coverage target: TBD.

## 5. Recording Results

Record results in the *Testing Log* in [Development Progress](13_DEVELOPMENT_PROGRESS.md) with: date, task ID, command or test plan, environment, result (Passed / Failed + counts), and who ran it.

## 6. Pending Decisions

- E2E tooling
- Coverage target
- CI provider and configuration

## 7. Related Documents

[Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Requirements](03_REQUIREMENTS.md) · [Deployment](12_DEPLOYMENT_GUIDE.md)
