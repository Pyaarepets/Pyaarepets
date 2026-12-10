# 13 — Development Progress (Task Tracker)

| Field | Value |
|---|---|
| **Purpose** | The authoritative development tracker: status of every task, its testing, and its commits and PRs |
| **Current status** | Active |
| **Last updated** | 2026-12-10 |
| **Dependencies** | [Roadmap](02_PRODUCT_ROADMAP.md), [Requirements](03_REQUIREMENTS.md), [Testing Strategy](11_TESTING_STRATEGY.md) |
| **Owner** | Product Owner / Tech Lead (TBD) |

---

## 1. Purpose

Anyone (human or AI) must be able to tell from this page alone what is done, what is in progress, and what is untested. **A task is complete only when Status = `Done` and Testing = `Passed` (or `N/A` with a reason).**

## 2. Current Status Summary

| Metric | Value |
|---|---|
| Features implemented (awaiting founder review) | 2: FEAT-001 login, signup, profile; FEAT-013 design v3.1 screens + backend |
| Features live in any environment | **0** (nothing deployed) |
| Tasks Done | 3 (ARC-001, FND-003, DOC-002) |
| Tasks In Review | 8 (DOC-001, FEAT-001, FEAT-007, FEAT-009, FEAT-013, FEAT-014, FEAT-015, FEAT-016) |
| Tasks In Progress / Paused | 1 (DIS-003, paused) |
| Tasks Backlog | 13 |

## 3. Conventions

- **Task ID:** `<PREFIX>-<NNN>`. Prefixes: `DOC`, `FND` (foundation), `DIS` (discovery), `ARC` (architecture), `FEAT`, `BUG`, `MIG`, `TEST`, `OPS`.
- **Priority:** `P0` critical, `P1` high, `P2` medium, `P3` low.
- **Status:** `Backlog`, `Ready`, `In Progress`, `In Review`, `Blocked`, `Paused`, `Done`, `Cancelled`.
- **Testing:** `Not Started`, `Not Run`, `In Progress`, `Passed`, `Failed`, `N/A`.
- **Dates:** YYYY-MM-DD. Use `—` if not applicable.
- **Commit/PR:** short SHA and/or `#PR`. Use `—` if none yet.

## 4. Task Tracker

| Task ID | Module | Description | Priority | Status | Assigned | Start | Completed | Testing | Commit / PR |
|---|---|---|---|---|---|---|---|---|---|
| DOC-001 | Documentation | Create Phase 1 documentation system (README, CLAUDE.md, AGENTS.md, docs/00–16) | P0 | In Review | Claude Code | 2026-11-29 | — | N/A (docs; link check passed) | `77903fb`; PR: — |
| DOC-002 | Documentation | Record accepted stack decisions D-003, D-006–D-009 | P0 | Done | Claude Code | 2026-11-29 | 2026-11-29 | N/A (docs; link check passed) | `f1cf60b` |
| FEAT-001 | Auth & Profile | Mobile + OTP signup (Frappe Redis cache); login via OTP, email/password (Frappe built-in), Google (Frappe Social Login Key); PyaarePets Profile DocType; profile APIs; Next.js login/signup/profile pages | P0 | In Review | Claude Code | 2026-11-29 | — | **Passed** (local): backend 34/34, web unit 29/29, e2e 12/12. Google round-trip and real SMS **Not Run**. | Branch `claude/laughing-fermat-1bivpw`; commit `2e0fbab`; PR: — |
| FND-003 | Repo setup | Add `.gitignore` (Python, Node/Next, secrets patterns) | P1 | Done | Claude Code | 2026-11-29 | 2026-11-29 | N/A (verified nothing unwanted is staged) | `2e0fbab` |
| FEAT-008 | Platform | Switch to Frappe 16 + ERPNext 16 (D-018): dependency declared; run the full suite on a v16 site and fix anything that breaks | P0 | Done | Claude Code | 2026-11-29 | 2026-11-29 | **Passed** on v16: backend 53/53 (test classes flagged as old-style `FrappeTestCase`; migrate to `IntegrationTestCase` in the Pet Parent rework) | `9f3b02f` |
| FEAT-009 | Pet Parent | `Pet Parent` DocType (replaces PyaarePets Profile, with migration patch); email-OTP signup/login via Default Outgoing Email Account; login page Pet Parent / Service Provider switch and Mobile OTP "coming soon"; profile updated; Frappe 16 test classes | P0 | In Review | Claude Code | 2026-11-29 | — | **Passed** on Frappe 16.61: backend 74/74, web 96/96, e2e 12/12, migration 17→17, email delivery verified | `ad3d3bb` |
| FEAT-010 | Platform | Follow Frappe 16 standards: `bench new-app` layout and configs; Pet Parent DocType re-exported by Frappe (Naming Series, `.js`, typed fields via `export_python_type_annotations`, v16 test template); Frappe pre-commit + semgrep clean (reviewed `nosemgrep` markers as in Frappe core); OTP email queued + sent by background job (fixes KI-021) | P0 | In Review | Claude Code | 2026-11-29 | — | **Passed** (Frappe 16.61): backend 77/77, web 96/96, e2e 12/12, pre-commit 12/12, semgrep 0, fresh install OK, real delivery via worker | `89bf5c3`, `aec7ee8` |
| FEAT-011 | Web | Move the website into Frappe: React app in `frontend/` (Doppio `bench add-spa`, `frappe-react-sdk`, React Router) served at `/`, `/login`, `/signup`, `/my-profile`, `/terms`, `/privacy`; `web/` (Next.js) removed; component-wise structure; KISS/DRY/YAGNI cleanup (unused SMS code removed, test helpers de-duplicated) | P0 | In Review | Claude Code | 2026-11-29 | — | **Passed**: backend 73/73, frontend 92/92, e2e 12/12 (served by Frappe), pre-commit 12/12, semgrep 0 | `81ce2e3` |
| FEAT-011b | Web | React app restructured into feature folders (D-024): per-feature `api.ts` (auth, profile), components, pages and tests; shared SDK helpers in `lib/frappe.ts` | P1 | In Review | Claude Code | 2026-11-29 | — | **Passed**: frontend 93/93, e2e 12/12, typecheck + oxlint clean | `01ecb31` |
| FEAT-012 | SEO | Public SEO pages as Frappe server-rendered pages (D-023): move home `/` to Frappe, plus service and provider pages with meta tags and sitemap. Needs founder approval of scope and content | P1 | Backlog | TBD | — | — | Not Started | — |
| FEAT-013 | Design v3.1 | Build the M1.1 v3.1 design on Frappe 16 + React (D-026): Pets + Providers modules (7 DocTypes + 5 child tables), permission hooks, APIs, daily reminder job, Desk decision buttons; React screens PP-01 to PP-18, PUB-07, PR-01 to PR-10; design tokens. Admin screens via Desk (D-027, provisional) | P0 | In Review | Claude Code | 2026-12-02 | — | **Passed** (local): backend 144/144 (128 + 16 pure), web 147/147, e2e auth flow 14/14, real-app walkthrough 16/16; Desk UI **Not Run** (assets blocked here) | Branch `claude/charming-wright-jmtw95` |
| FEAT-014 | Platform | Founder review round (D-031 to D-036): REST-first API, no `ignore_permissions` except sign-up/role grant, account type at sign-up + List your business, consent not stored (onboarding removed), forgot/reset password pages, Breed + Service masters, rate card, State = India Compliance list, shared UI components (no duplication), clearer duplicate messages, short comments | P0 | In Review | Claude Code | 2026-12-03 | — | **Passed** (local): backend 152/152 (136 + 16), web 151/151, e2e 14/14, real-app walkthrough 18/18 | Branch `claude/charming-wright-jmtw95` |
| FEAT-015 | Platform | Founder review round 2 (D-037 to D-042): login = Google or email + password (no email-code login); sign-up asks for a password, no mobile anywhere; forgot password with an emailed 6-digit code; Google sign-ups finish on "Almost done"; pet photo at add and via the photo menu; profile completeness bar with "Add:" links; file attached on the record (Documents screen removed); Find care wording, "From ₹X", verified without date; My profile without ID and sign-in methods; no sessions card; business multi-category, no renewal, rate card only; fixed uploads never setting the document field | P0 | In Review | Claude Code | 2026-12-09 | — | **Passed** (local): backend 158/158 (142 + 16), web 154/154, e2e 14/14 | Branch `claude/charming-wright-jmtw95` |
| FEAT-016 | Platform | Founder review round 4 (2026-12-10): removed password card on My profile and its endpoint; removed grievance-officer line on Help; no date on Home; age in whole years; timeline filters for every record type and "Add health record" starts on the filtered type; one dropdown chevron; real errors only, general message for Frappe internals and server faults; code emails survive a deleted Email Template. Redesign (approved 2026-12-10, D-048): pet profile with photo gallery, upcoming care and timeline preview; pets list cards; Home pet row and "Which pet?" sheet; allergy status and diagnosed date; record icons; Terms layout | P0 | In Review | Claude Code | 2026-12-10 | — | **Passed** (local): backend 177/177 (161 + 16), web 168/168; e2e Not run | Branch `claude/tender-planck-9id1x9` |
| DIS-003 | Discovery | Founder decision session: Topics 1–17, then Founder Decision Summary | P0 | Paused (Topics 1–4 done; Topic 5 started: services = all) | Founder + Claude Code | 2026-11-29 | — | N/A | — |
| ARC-001 | Architecture | Confirm stack: D-003, D-006, D-007, D-008, D-009 | P0 | Done (decision) | Founder | 2026-11-29 | 2026-11-29 | N/A (decision) | `f1cf60b` |
| FND-001 | Governance | Assign Product Owner, Tech Lead, team; fill owners in docs | P0 | Backlog | TBD | — | — | N/A | — |
| FND-002 | Governance | Enable branch protection on `main` | P1 | Backlog | Repo admin | — | — | N/A | — |
| FND-004 | Repo setup | Decide on and add a LICENSE | P3 | Backlog | TBD | — | — | N/A | — |
| DIS-001 | Discovery | Product vision, personas, MVP scope | P0 | Backlog | Founder | — | — | N/A | — |
| DIS-002 | Discovery | Human-led **read-only** review of the existing Supabase app (sanitised schema) | P1 | Backlog | TBD | — | — | N/A | — |
| ARC-002 | Architecture | Decide Supabase relationship (D-004) and hosting (D-005) | P0 | Backlog | Founder | — | — | N/A | — |
| ARC-003 | Architecture | ERPNext modules (D-010); founder review of provisional D-012, D-013, D-014 | P1 | Backlog | Founder | — | — | N/A | — |
| FEAT-002 | Auth | Integrate an SMS gateway for OTP (D-015), incl. DLT registration | P0 (before launch) | Backlog | TBD | — | — | Not Started | — |
| FEAT-003 | Auth | Configure Google Social Login Key and test the full Google round-trip | P1 | Backlog | TBD (needs Google Cloud credentials) | — | — | Not Started | — |
| FEAT-004 | Mobile | Expo app: login/signup/profile using the same APIs | P1 | Backlog | TBD | — | — | Not Started | — |
| FEAT-005 | Profile | Profile photo upload (`profile_image` field exists; no UI) | P3 | Backlog | TBD | — | — | Not Started | — |
| FEAT-006 | Legal | Terms & Conditions (published 2026-11-29 from the founder's text) and Privacy Policy (text still needed) | P0 (before launch) | In Progress | Founder / Claude Code | 2026-11-29 | — | Terms page: Passed (React test checks every section) | `b9eaa2c` |
| FEAT-007 | Platform | Move the Frappe app to the repo root for Frappe Cloud; add React component tests and extra backend tests; testing and change-control rules | P0 | In Review | Claude Code | 2026-11-29 | — | **Passed** (local): backend 53/53, web 93/93, e2e 12/12 | `b9eaa2c` |
| OPS-001 | CI | GitHub Actions: backend tests on a bench, web lint/typecheck/test/build | P1 | Backlog | TBD | — | — | Not Started | — |

## 5. Testing Log

| Date | Task ID | What was tested / command | Environment | Result | By |
|---|---|---|---|---|---|
| 2026-11-29 | DOC-001 | File, section and relative-link check script | Local container | 21 files, 0 problems | Claude Code |
| 2026-11-29 | DOC-002 | Same check after the stack update | Local container | 21 files, 0 problems | Claude Code |
| 2026-11-29 | FEAT-001 | `python -m unittest … test_utils_pure.py` | Python 3.13, no Frappe | 7/7 passed | Claude Code |
| 2026-11-29 | FEAT-001 | `bench --site test.localhost run-tests --app pyaarepets` | Local throwaway bench: Frappe 15.128.0, ERPNext 15.127.0, MariaDB 10.11, Redis, Python 3.11 | First run 32/34 (bug: wrong `rename_doc` call, fixed); re-run **34/34 passed** | Claude Code |
| 2026-11-29 | FEAT-001 | `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` (web) | Node 22, Next.js 15.5.29 | 29/29 passed; typecheck, lint and build clean | Claude Code |
| 2026-11-29 | FEAT-001 | `npm run test:e2e` (Chromium, iPhone 13 profile) against `next start` + Frappe dev server | Same local bench | First run 7/8 (test selector bug, fixed); re-runs **12/12 passed**, including after UI fixes | Claude Code |
| 2026-11-29 | FEAT-001 | Google OAuth round-trip; real SMS delivery | — | **Not Run** (no Google credentials, no SMS provider) | — |
| 2026-11-29 | FEAT-007 | **Baseline before changes:** backend `run-tests` + web `npm test` | Local bench | 34/34 and 29/29 passed | Claude Code |
| 2026-11-29 | FEAT-007 | After moving the app to the root: editable install, `uv build --wheel`, `bench migrate`, backend `run-tests` | Local bench | Install OK; wheel has `pyaarepets/` only; 34/34 passed | Claude Code |
| 2026-11-29 | FEAT-007 | Backend with new `test_platform.py` | Local bench | First run 18/19 (test-setup issue: System Settings on an un-wizarded site; test fixed); then **53/53 passed** | Claude Code |
| 2026-11-29 | FEAT-007 | Web `npm test` (Vitest + RTL), `typecheck`, `lint`, `build` | Node 22 | **93/93 passed**; one type error in a test fixed; lint and build clean | Claude Code |
| 2026-11-29 | FEAT-007 | `npm run test:e2e` after the restructure | Local bench + `next start` | **12/12 passed** | Claude Code |
| 2026-11-29 | FEAT-008 | Fresh `bench new-site` with erpnext + pyaarepets, then `bench --site test16.localhost run-tests --app pyaarepets` | Local Frappe 16.61.0 + ERPNext 16.61.0, Python 3.14 | Install OK; **53/53 passed** | Claude Code |
| 2026-11-29 | FEAT-009 | **Baseline before changes:** backend on v16; web `npm test` | Local Frappe 16.61 + ERPNext 16.61 | 53/53 and 93/93 passed | Claude Code |
| 2026-11-29 | FEAT-009 | `bench migrate` with a seeded legacy "PyaarePets Profile" row (17 legacy rows in total) | Local v16 site | 17 Pet Parents created, fields and language mapped, role added, old DocType removed, patch logged | Claude Code |
| 2026-11-29 | FEAT-009 | Backend `run-tests --app pyaarepets` | Local v16 site | Run 1: `setUpClass` error (Frappe 16 auto test-record generation walked into an uninstalled DocType; fixed with `IGNORE_TEST_RECORD_DEPENDENCIES`). Run 2: 1 error found a real bug (duplicate mobile raised `DuplicateEntryError` instead of a validation error; fixed). Run 3: **74/74 passed** (66 integration + 8 pure) | Claude Code |
| 2026-11-29 | FEAT-009 | Web `npm test`, `typecheck`, `lint`, `build` | Node 22 | Run 1: 95/96 (test expectation fixed: hint hidden while an error is shown). Run 2: **96/96 passed**; typecheck, lint and build clean | Claude Code |
| 2026-11-29 | FEAT-009 | `npm run test:e2e` (`next start` + Frappe 16 dev server) | Local v16 site | **12/12 passed** | Claude Code |
| 2026-11-29 | FEAT-009 | Real OTP email: local SMTP server registered as Default Outgoing; `send_otp` via the website | Local v16 site | Run 1 failed in the sandbox only (Frappe email CSS needs built desk assets; KI-019; stubbed locally). Then: email delivered, subject correct, code in inbox = code in server log, Email Queue = Sent, code **not** stored (redacted) | Claude Code |
| 2026-11-29 | FEAT-010 | Baseline: backend 74/74, web 96/96. After: `ruff check` + `ruff format --check` (v0.14.10, Frappe template rules) clean; fresh `git clone` → `bench new-site` with erpnext + pyaarepets OK; `migrate` + `run-tests` 74/74; web 96/96 | Local Frappe 16.61 | **Passed** | Claude Code |
| 2026-11-29 | FEAT-010 | Reference DocType generated by Frappe; Pet Parent re-saved through Frappe (dev mode) → canonical JSON, `.js`, typed fields | Local v16 | Done | Claude Code |
| 2026-11-29 | FEAT-010 | `pre-commit run --all-files` (Frappe template hooks) | Local | 12/12 hooks passed (after layout-only ruff fixes) | Claude Code |
| 2026-11-29 | FEAT-010 | Frappe semgrep rules (48 rules) | Local | First: 5 findings (4 guest endpoints for review, 1 raw redis counter); annotated the same way as Frappe core after review → **0 findings**. `r/python.lang.correctness` not run locally (semgrep.dev unreachable); runs in CI | Claude Code |
| 2026-11-29 | FEAT-010 | e2e after re-export | Local v16 + `next start` | Step 4 failed: `send_otp` returned **500** with the mail server down (real bug, KI-021) | Claude Code |
| 2026-11-29 | FEAT-010 | After fix: backend `run-tests` | Local v16 | First 76/77 (my new test's mock was wrong; fixed) → **77/77** (69 + 8) | Claude Code |
| 2026-11-29 | FEAT-010 | Live check with `bench worker`: mail DOWN → `send_otp` HTTP 200, queue "Not Sent" (retry 1); mail UP → delivered by worker, inbox code = server code, queue "Sent"; then e2e | Local v16 + worker + test SMTP | **Passed**; e2e **12/12** | Claude Code |
| 2026-11-29 | FEAT-010 | Web `npm test` | Node 22 | 96/96 | Claude Code |
| 2026-11-29 | FEAT-011 | Baseline before changes | Local v16 | backend 77/77, web (Next.js) 96/96 | Claude Code |
| 2026-11-29 | FEAT-011 | Frontend `yarn test` (Vitest + RTL + MSW), `tsc`, `oxlint`, `yarn build` | Node 22 | Found and fixed: SDK `call()` returns `{message}` (5 failing tests → unwrapped in `api.ts`); missing `@testing-library/dom`; Tailwind 4 colour variable in the logo. Final **92/92**, typecheck and lint clean, build OK | Claude Code |
| 2026-11-29 | FEAT-011 | Frappe serving check: GET `/`, `/login`, `/signup`, `/my-profile`, `/terms`, `/privacy` | Local v16 | All 200 with the React page and a per-session CSRF token. `/profile` conflicts with Frappe core → founder chose `/my-profile`. Route cache had to be cleared (KI-023) | Claude Code |
| 2026-11-29 | FEAT-011 | e2e against Frappe (no Node server) | Local v16 + worker | First runs: step 4 failed. Cause 1: the test typed before React Router rendered the new page (test now waits for the heading). Cause 2: rate limit 429 after debugging (limits reset locally). Then **12/12** | Claude Code |
| 2026-11-29 | FEAT-011 | Backend after removing unused SMS code (−4 tests) and moving test helpers | Local v16 | Pure tests broke when helpers imported Frappe in `tests/__init__.py`; moved to `tests/utils.py`. Final **73/73** (66 + 7) | Claude Code |
| 2026-11-29 | FEAT-011 | pre-commit (all files) + Frappe semgrep (whole repo incl. `frontend/`) | Local | 12/12 hooks; semgrep 2 findings in Doppio's `www/frontend.py` (dev-only guest method, untranslated message) → fixed → **0** | Claude Code |
| 2026-11-29 | FEAT-011b | Baseline frontend 92/92; after the move (git mv) and API split: typecheck (relative `./ui` imports fixed), oxlint, `vitest` **93/93** (+1 shared-helper test), build OK, e2e against Frappe **12/12** | Local v16 | Passed | Claude Code |
| 2026-11-29 | FEAT-001 | `bench --site test16.localhost run-tests --app pyaarepets` (incl. new footer test, email-account checks) | Local Frappe 16 + ERPNext 16 | 67/67 + 7/7 pure passed | Claude Code |
| 2026-11-29 | FEAT-001 | `yarn test`, `tsc`, `oxlint`, `yarn build` (incl. logged-in home, /sign-in and /signup redirect tests) | Local, Node 22 | 101/101 passed; typecheck, lint, build OK | Claude Code |
| 2026-11-29 | FEAT-001 | `pre-commit run --all-files`; Frappe semgrep rules | Local | Passed; 0 findings | Claude Code |
| 2026-11-29 | FEAT-001 | Browser e2e `node e2e/auth-flow.e2e.cjs` against Frappe 16 | Local Frappe 16 | Steps 1–11 passed (incl. logo → My profile when logged in, /sign-in and /signup redirect); step 12 failed due to a test-order bug, which was fixed; the re-run was stopped at the founder's request | Claude Code |
| 2026-12-02 | FEAT-013 | Baseline before changes: `bench run-tests --app pyaarepets`; `yarn test`, `tsc`, `oxlint` | New local bench: Frappe 16 + ERPNext 16 (version-16), Python 3.14, MariaDB, Redis, Node 24 | Backend 67/67 + 7/7 pure; web 101/101; typecheck and lint clean | Claude Code |
| 2026-12-02 | FEAT-013 | Backend after changes (DocType tests in each DocType folder + `tests/test_pets_api.py`, `test_care_api.py`, profile/platform additions) | Same bench | First runs found and fixed: reminder job aborted when no email account was set up (now logs once, in-app still sent); DocPerm write/create/delete defaulted to 1 (now explicit, regression test added); fixture left session as Administrator; an enquiry notification missed its link. Final **128/128 + 16/16 pure passed** | Claude Code |
| 2026-12-02 | FEAT-013 | `pre-commit run --all-files`; Frappe semgrep rules on `pyaarepets/` and `frontend/src` | Local | Passed; 0 findings | Claude Code |
| 2026-12-02 | FEAT-013 | `yarn test`, `yarn typecheck`, `yarn lint`, `yarn build` | Node 24 | **147/147 passed**; typecheck and lint clean; build OK (530 kB bundle warning, KI-028). 4 existing tests changed on purpose for D-029 (post-login page `/home`; landing button "Open PyaarePets") | Claude Code |
| 2026-12-02 | FEAT-013 | Real-app walkthrough (Playwright, phone 390 px + desktop) against `bench serve` + worker: home, pets, profile, timeline, add record, reminders, share, passport + public view, find care, provider + enquiry, account, business dashboard, propose time, parent confirms, notifications | Local | First run found a real bug (lists stale for up to 2 s after a change; fixed centrally in `usePostMethod`, regression test added). Final **16/16 steps, 0 console errors** | Claude Code |
| 2026-12-02 | FEAT-013 | Browser e2e `node e2e/auth-flow.e2e.cjs` (updated for onboarding → /home) | Local Frappe 16 + worker | First run: OTP not found (server output buffered in the log file; restarted with PYTHONUNBUFFERED=1). Then step 9 still expected the old "My profile" button (updated for D-029). Final **14/14 passed** | Claude Code |
| 2026-12-02 | FEAT-013 | State field on Pet Parent and Service Provider (added via Frappe DocType API): baseline then after | Local Frappe 16 | Baseline backend 128/128 + 16/16, web 147/147. After: backend 129/129 + 16/16, web 148/148 (+1 test each) | Claude Code |
| 2026-12-03 | FEAT-014 | Baseline before changes (same suites) | Local Frappe 16 | Backend 129/129 + 16/16, web 148/148 | Claude Code |
| 2026-12-03 | FEAT-014 | Backend after changes | Local Frappe 16 | Found and fixed while testing: new Breed/Service DocPerms defaulted to write/create/delete (DocPerm test caught it); duplicate-mobile error used a non-validation class; Float weight can't be NULL; `frappe.set_user` flagged by semgrep (sign-up now creates the Pet Parent after login). Final **136/136 + 16/16** | Claude Code |
| 2026-12-03 | FEAT-014 | `yarn test`, `typecheck`, `lint`, `build` | Node 24 | **151/151**; typecheck, lint, build OK. Tests rewritten for REST (fake server now answers `/api/resource`); behaviour changes per D-031 to D-036 | Claude Code |
| 2026-12-03 | FEAT-014 | Real-app walkthrough (Playwright, phone): login, forgot password, home, add pet with breed, add record, summary refresh, documents, reminders, rate card with breed filter, enquiry over REST, account, profile with State, business-only landing, listing rate card, inbox reply + internal note, note hidden from the parent over REST | Local + worker | **18/18 steps, 0 console errors** | Claude Code |
| 2026-12-03 | FEAT-014 | `pre-commit run --all-files`; Frappe semgrep | Local | Passed; 0 findings | Claude Code |
| 2026-12-03 | FEAT-014 | Browser e2e `node e2e/auth-flow.e2e.cjs` (updated: no onboarding, one login, "No account found" message, landing page step) | Local Frappe 16 + worker | First runs failed on steps that still expected the removed switch/onboarding and the logo (no logo in the phone app shell); updated. Final **14/14 passed** | Claude Code |
| 2026-12-09 | FEAT-015 | Baseline before changes | Local Frappe 16 | Backend 137/137 + 16/16, web 152/152 (all passing) | Claude Code |
| 2026-12-09 | FEAT-015 | Backend after changes (`bench --site dev.localhost run-tests --app pyaarepets` + pure tests) | Local Frappe 16 | Found while testing: Frappe 16's `validate_reset_password` is a no-op, so the reset limit is now enforced on reset-code sends. Tests changed for approved behaviour (no mobile at sign-up, password at sign-up, reset purpose instead of login, multi-category, no renewal, rate card only). Final **142/142 + 16/16** | Claude Code |
| 2026-12-09 | FEAT-015 | `yarn test`, `typecheck`, `lint`, `build` | Node 24 | **154/154**; typecheck, lint, build OK. Tests rewritten for the approved changes (login, sign-up, forgot password, profile, account, pets, care, business); new tests: Google "Almost done", photo menu, add-pet photo, completeness bar, record attachment, multi-category. Regression test for uploads not setting the field | Claude Code |
| 2026-12-09 | FEAT-015 | Browser e2e `node e2e/auth-flow.e2e.cjs` (updated: password login only, password at sign-up, no ID/mobile on profile, forgot password with code, login with the reset password) | Local Frappe 16 | First run: OTP not found (server console was buffered; rerun with `PYTHONUNBUFFERED=1`). Final **14/14 passed** | Claude Code |
| 2026-12-09 | FEAT-015 | `pre-commit run --all-files`; Frappe semgrep | Local | First run reformatted 9 Python files (ruff), then passed; semgrep 0 findings. Backend re-run after formatting: 142/142 + 16/16 | Claude Code |
| 2026-12-09 | FEAT-015 | Bug: `bench migrate` on a site with Frappe but no ERPNext failed in `after_migrate` ("No module named frappe.core.doctype.issue_type"). Root cause: the app uses ERPNext's Issue / Issue Type but did not declare ERPNext in `required_apps`. Fixed (`required_apps = ["frappe/erpnext"]`, `erpnext` in `[tool.bench.frappe-dependencies]`) with a test | Local Frappe 16 | Backend **143/143 + 16/16** | Claude Code |
| 2026-12-09 | FEAT-015 | Emails (founder request): verification code and new welcome emails (Pet Parent / business) as Email Templates created once on install/migrate (Desk edits kept), shared branded layout (Website Settings app logo when set), welcome queued once at account set-up, footer without "Pet care in Surat, Gujarat". Baseline 143/143 + 16/16 | Local Frappe 16 | First run: one test leaked its Desk edit into the next (cleanup added). Final backend **149/149 + 16/16**; previews rendered for founder review | Claude Code |
| 2026-12-09 | FEAT-015 | Home: hide "Due soon" when nothing is due; header divider on every page (founder request). Home test updated (empty state no longer shows "All caught up.") | Node 24 | Web **154/154**; typecheck, lint, build OK | Claude Code |
| 2026-12-09 | FEAT-015 | Home header: soft teal band (design option B, founder pick), date above "Good evening, <name>", bell in a white circle, no divider on Home; other pages keep the divider. Greeting assertions updated in Home, Account and e2e tests (heading text changed from "Hi <name>") | Frappe 16, Node 24 | Backend **149 + 16 pure** OK; web **154/154**; typecheck, lint, build OK; e2e **14/14** | Claude Code |
| 2026-12-09 | FEAT-015 | Founder review round 3 (D-044 to D-046): smaller corners/controls, no header divider, required *, full-width tabs; Add pet age + weight; pet ⋯ menu and delete-with-summary (enquiries kept as "Deleted pet"); Account redesign with confirm-to-log-out panel; Pet Parents can't list a business (`enable_business` removed); Pet Parent Desk Connections tab; Service Enquiry `pet` made optional (DocType API). Tests changed for the approved behaviour: business sign-up via Pet Parent replaced by "Pet Parent can't list a business"; delete pet no longer blocked by enquiries; Account logout now confirms; Add pet labels | Frappe 16, Node 24 | Baseline before: backend 149 + 16, web 154/154, e2e 14/14. After: backend **153 + 16** OK; web **159/159**; typecheck, lint, build OK; e2e **14/14** | Claude Code |
| 2026-12-10 | FEAT-015 | No archive (D-047): Pet `status` field removed through the DocType API; ⋯ menu is Edit and Delete only; home, pets list and profile stats show every pet; enquiries no longer check for an active pet. Tests changed for the removed behaviour: "lists active pets" now checks no status filter, the archived-pet enquiry check is removed, the menu test checks only Edit and Delete | Frappe 16, Node 24 | Baseline before: backend 153 + 16, web 159/159, e2e 14/14. After: backend **154 + 16** OK; web **159/159**; typecheck, lint, build OK; e2e **14/14** | Claude Code |
| 2026-12-10 | FEAT-016 | Baseline before changes (new local bench: Frappe 16 + ERPNext 16 version-16, Python 3.14, MariaDB 10.11; Desk assets not built, codeload.github.com blocked) | Local | Backend 154/154 + 16/16 pure; web 159/159 | Claude Code |
| 2026-12-10 | FEAT-016 | Reproduced on the local site: (a) Guest reset code fails with "no permission for Email Template" when the template is missing; (b) deleting a User in Desk with an unlisted Pet Parent fails with "SAVEPOINT process_linked_doc does not exist" (Frappe core masks LinkExistsError, KI-036); (c) Help & support "DocType" permission error not reproducible (KI-037) | Local Frappe 16 + dummy SMTP | (a) fixed with regression test (fails before, passes after); (b), (c) recorded | Claude Code |
| 2026-12-10 | FEAT-016 | D-049 user delete: new test deletes a User with a pet, record and enquiry (all pet data gone; provider inbox shows "Deleted account", cancelled); replayed the Desk "Delete linked documents" call (User + Contact + Pet Parent + pet) over HTTP on the local site, which deletes all of them (failed with the SAVEPOINT error before). `run-tests --app pyaarepets` + pure, pre-commit, semgrep | Local | Backend **161/161 + 16/16**; pre-commit passed; semgrep 0 findings | Claude Code |
| 2026-12-10 | FEAT-016 | Approved redesign built: `bench --site dev.localhost run-tests --app pyaarepets` + pure; `yarn test`, `typecheck`, `lint`, `vite build` (inside the bench); screenshots of every changed screen with Playwright against the local site (no console errors). New tests: allergy status and no next due (DocType + form + timeline + shared passport), pet photos (only images, max 10, profile photo public, not another pet's/parent's), reminder record type on Home, pet page sections, gallery, pets-list cards, Home "Which pet?" sheet, Terms contents/print. Tests changed for approved behaviour: pet page (no progress bar or section links, actions on the pet), pets list subtitle and Add pet sheet, Home actions are buttons, timeline headline shows the weight alone | Local | Backend **160/160 + 16/16**; web **168/168**; typecheck, lint, build OK; e2e Not run | Claude Code |
| 2026-12-10 | FEAT-016 | After changes: `bench --site dev.localhost run-tests --app pyaarepets` + pure; `yarn test`, `typecheck`, `lint`, `vite build` (inside the bench); e2e `auth-flow.e2e.cjs` updated (password step now checks there is no password card) but **Not run**. Tests changed for approved behaviour: set-password tests removed with the endpoint (password policy now tested on `accounts.clean_password`, used at sign-up), profile has no `has_password`, Home has no date, age in years, "Add health record" wording | Local | Backend **154/154 + 16/16**; web **159/159**; typecheck, lint, build OK | Claude Code |

## 6. Blockers

| Task ID | Blocker | Since |
|---|---|---|
| FEAT-002 | SMS provider not chosen (D-015) | 2026-11-29 |
| FEAT-003 | Google OAuth client credentials needed | 2026-11-29 |
| ARC-002, ARC-003 | Awaiting founder decisions (DIS-003 paused) | 2026-11-29 |

## 7. Pending Decisions

See [Decision Log](15_DECISION_LOG.md): D-004, D-005, D-010, D-015, and the provisional D-013, D-014.

## 8. Related Documents

[Roadmap](02_PRODUCT_ROADMAP.md) · [Testing Strategy](11_TESTING_STRATEGY.md) · [Known Issues](14_KNOWN_ISSUES.md) · [Changelog](16_CHANGELOG.md)
