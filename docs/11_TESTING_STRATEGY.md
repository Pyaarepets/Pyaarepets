# 11 — Testing Strategy

| Field | Value |
|---|---|
| **Purpose** | Defines test levels and tooling, and how test results are recorded |
| **Current status** | Active. Backend, web unit and e2e tests exist for FEAT-001. No CI yet. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | D-003, [Requirements](03_REQUIREMENTS.md), [Development Progress](13_DEVELOPMENT_PROGRESS.md) |
| **Owner** | QA (TBD) |

---

## 1. Purpose

This document makes sure every feature is verified, and that recorded test results are real.

## 2. Current Status

| Suite | Location | Count | Last result |
|---|---|---|---|
All results below are on **Frappe 16.61.0 + ERPNext 16.61.0, Python 3.14** (FEAT-009, 2026-11-29).

| Suite | Location | Count | Last result |
|---|---|---|---|
| Backend pure unit (phone, OTP hashing, email masking) | `pyaarepets/tests/test_utils_pure.py` | 8 | Passed |
| Pet Parent DocType (`IntegrationTestCase`) | `pyaarepets/pyaarepets/doctype/pet_parent/test_pet_parent.py` | 8 | Passed |
| Email-OTP signup and login API | `pyaarepets/tests/test_auth.py` | 20 | Passed |
| Profile and password API | `pyaarepets/tests/test_profile.py` | 9 | Passed |
| Platform: install, permissions, OTP email queue + background send, SMS (coming soon), dev OTP, Google, password policy, migration patch | `pyaarepets/tests/test_platform.py` | 32 | Passed |
| Frappe linters: pre-commit (ruff, prettier, eslint, checks) + Frappe semgrep rules | repo root | 12 hooks / 48 rules | Passed / 0 findings |
| Frontend lib: validators, errors, API hooks (frappe-react-sdk + MSW), ticket storage | `frontend/src/lib/__tests__/` | 42 | Passed |
| Frontend components and pages (Vitest + RTL + MSW) | `frontend/src/components/__tests__/`, `frontend/src/pages/__tests__/` | 50 | Passed |
| Frontend typecheck / oxlint / build | `frontend/` | — | Passed |
| End-to-end (browser + real Frappe 16) | `frontend/e2e/auth-flow.e2e.cjs` (against Frappe serving the built app) | 12 steps | Passed |
| Migration patch on real data | `bench migrate` on a v16 site with 17 legacy profiles | 17 → 17 | Passed |
| OTP email via Default Outgoing account | local test mail server registered as the default outgoing account | delivered, code matches, body redacted | Passed |

Earlier runs used a throwaway local environment (Frappe 15.128.0, ERPNext 15.127.0, MariaDB 10.11, Redis, Python 3.11, Node 22, Chromium via Playwright 1.63). **No CI exists yet** (OPS-001).

## 3. Test Levels

| Level | Tool / command | Scope |
|---|---|---|
| Backend pure unit | `python -m unittest discover -s pyaarepets/tests -p "test_utils_pure.py" -t .` (from the repo root) | Phone normalisation, OTP hashing; no Frappe needed |
| Backend integration | `bench --site <test-site> run-tests --app pyaarepets` | APIs, DocType validation, permissions, Redis OTP store. SMS and session creation are stubbed. |
| Web unit + React | `cd web && npm test` | Validators, API client and every API wrapper, OTP form, password form, Google button, login/signup/profile pages, middleware redirects, Terms page content |
| Web static | `npm run typecheck && npm run lint && npm run build` | Types, lint, production build |
| E2E | `cd frontend && E2E_OTP_LOG=<frappe console log> yarn test:e2e` | Real browser → Frappe-served React app: signup, login (OTP and password), profile edit, email rename, set password, logout, access control |
| Manual / UAT | Checklist (TBD) | Google login once a Social Login Key exists (FEAT-003); real SMS once D-015 is decided |

## 4. Rules

- Tests run on a **dedicated local test site** with synthetic data. Never against staging or production.
- The site needs `allow_tests: true`. E2E needs `developer_mode: 1`, so OTPs go to the server log instead of SMS.
- `pyaarepets_dev_fixed_otp` (dev only, ignored unless `developer_mode`) can be used for deterministic e2e runs. Never set it on a shared or production site.
- **Mandatory (founder rule):** every change ships with backend and React tests. Run the full suite before (baseline) and after every change and report both. Never weaken tests to pass. See CLAUDE.md §7 and §8.
- **Record only actual results.** If tests were not run, record `Not Run`.
- Not covered by automated tests yet: the real Google OAuth round-trip with Google's servers (the authorize URL and state are tested), real SMS delivery, rate limits at the HTTP layer (Frappe's IP limiter is bypassed when functions are called directly in tests).

## 5. Recording Results

Record results in the *Testing Log* in [Development Progress](13_DEVELOPMENT_PROGRESS.md): date, task ID, command, environment, result, who ran it.

## 6. Pending Decisions

- CI provider and pipeline (OPS-001)
- Coverage target
- Whether to adopt `@playwright/test` as the e2e runner as the suite grows

## 7. Related Documents

[Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Requirements](03_REQUIREMENTS.md) · [Deployment](12_DEPLOYMENT_GUIDE.md)
