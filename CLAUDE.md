# CLAUDE.md — Instructions for Claude Code

| Field | Value |
|---|---|
| **Purpose** | Mandatory operating rules for Claude (Claude Code) working in this repository |
| **Current status** | Active |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [README.md](README.md), [AGENTS.md](AGENTS.md), [Project Handbook](docs/00_PROJECT_HANDBOOK.md) |

> These rules are the same as the ones in [AGENTS.md](AGENTS.md). If the two files ever disagree, **AGENTS.md is the source of truth** and this file must be fixed.

---

## 1. Project Snapshot (keep current)

- **Phase:** Early development. FEAT-001 (login, signup, profile) is implemented and tested locally, awaiting founder review. **Nothing is deployed.** The founder decision session (DIS-003) is paused.
- **Product:** a two-sided pet-care platform (B2C pet parents, B2B providers). Pilot in Surat, Gujarat.
- **Framework version: Frappe 16 + ERPNext 16** (Python 3.14, Node 24). `pyproject.toml` declares `frappe >=16.0.0,<17.0.0`. Write all code for Frappe 16 APIs.
- **Accepted stack:** Frappe + ERPNext backend (D-003, D-006); Next.js + TypeScript web (D-007); React Native + Expo mobile (D-008); shared secure API layer with consistent auth and permissions for web and mobile (D-009).
- **Auth (D-011):** signup is mobile + OTP only (OTP in Frappe Redis cache). Login: OTP, Frappe email/password, Frappe Google Social Login.
- **Pending:** hosting (D-005), Supabase future (D-004), ERPNext modules (D-010), SMS gateway (D-015). Provisional and awaiting founder review: monorepo (D-012), guest OTP endpoints (D-013), proxy session (D-014).
- **Do not start other application development.** Only FEAT-001 (auth/profile) was approved early (D-016). Everything else waits for the founder to approve the finalised blueprint.
- **Never put business rules only in a client** (web or mobile). The server enforces everything.
- **Legacy system:** An existing Supabase app lives outside this repository. **Do not touch it.**

## 2. Before Starting Any Task — Required Reading Order

1. `README.md`
2. `CLAUDE.md` (this file)
3. `docs/00_PROJECT_HANDBOOK.md`
4. `docs/13_DEVELOPMENT_PROGRESS.md`: find out the real status of every related task
5. `docs/04_SYSTEM_ARCHITECTURE.md` and any doc relevant to the task (05–12)
6. `docs/15_DECISION_LOG.md`: do not re-decide anything that is already Accepted

**Never assume an unfinished feature is complete.** The tracker status and the code are the only evidence. A task is complete only when its status is `Done` **and** its testing status is `Passed`.

## 3. Hard Safety Rules (non-negotiable)

- Do **not** modify, migrate, or connect to the existing Supabase application or its database.
- Do **not** access any production database or production system.
- Do **not** deploy anything to any environment.
- Do **not** read, print, commit, or expose credentials, API keys, tokens, `.env` files or `site_config.json` secrets.
- Do **not** push to `main`. Work only on a feature or documentation branch.
- Do **not** create a pull request unless a human asks for one.
- Do **not** invent features, decisions, or test results. Mark unknowns as **TBD**.

## 4. Before Completing Any Development Task

- [ ] Update the task row in `docs/13_DEVELOPMENT_PROGRESS.md`: status, dates, testing status, commit/PR.
- [ ] Add an entry under `[Unreleased]` in `docs/16_CHANGELOG.md` for user-visible or notable changes.
- [ ] Update the technical docs you affected (DocType Catalog, API, DB Design, Roles, and so on).
- [ ] Record any significant decision in `docs/15_DECISION_LOG.md`.
- [ ] Write tests for the change (backend + React), run the full suite before and after, and record the commands and actual results (§7). If tests were not run, write `Not run`.
- [ ] If the change alters an existing flow, confirm it with the founder **before** implementing (§8).
- [ ] Add new bugs, limitations, or risks you found to `docs/14_KNOWN_ISSUES.md`.
- [ ] Update the `Last updated` date of every doc you edited.

## 5. Conventions

- Commit message format is in [Project Handbook §6](docs/00_PROJECT_HANDBOOK.md).
- Reference task IDs (for example `DOC-001`) in commits and PRs.
- Frappe conventions are in [Handbook §7](docs/00_PROJECT_HANDBOOK.md) and the [DocType Catalog](docs/06_DOCTYPE_CATALOG.md).

## 6. Commands

```bash
# Backend pure unit tests (no Frappe needed), from the repo root
python -m unittest discover -s pyaarepets/tests -p "test_utils_pure.py" -t .
# Backend integration tests (local bench with the app installed; see docs/12 §4)
bench --site <test-site> run-tests --app pyaarepets
# Web, from web/
npm test && npm run typecheck && npm run lint && npm run build
# End-to-end (local Frappe dev site + `next start`)
E2E_OTP_LOG=<frappe console log> npm run test:e2e
```

Local setup: [Deployment Guide §4](docs/12_DEPLOYMENT_GUIDE.md).

## 7. Testing Policy (founder rule, 2026-11-29). MANDATORY

1. **Every change ships with automated tests.** That covers new features, bug fixes and UI changes:
   - Backend (Frappe): unit and/or integration tests in `pyaarepets/tests/` for every API, DocType rule, permission and service function.
   - Web (React/Next.js): component/page tests with Vitest + React Testing Library in `web/src/**/__tests__/` for every page, component, form validation, API call and redirect.
   - User flows: extend the browser e2e test (`web/e2e/`) when a flow changes.
2. **Confirm "working" before changing anything.** Run the full suite first and report the baseline (for example "backend 53/53, web 93/93, e2e 12/12 passing"). If the baseline is not green, stop and report before making changes.
3. **Confirm "working" after the change.** Run the full suite again and report the real results in the reply and in `docs/13` (Testing Log).
4. **Never delete, skip or weaken a test to make it pass.** If a test must change because behaviour changed, say so explicitly and get approval (rule 8).
5. Never record a test as passed unless it was actually run.

## 8. Change-Control Policy (founder rule, 2026-11-29). MANDATORY

- **Any change to an existing, working flow must be described to the founder and confirmed _before_ it is implemented.** "Existing flow" includes signup, login, profile, Terms text, and anything else marked implemented in `docs/13`.
- The description must say what changes, why, what the user will see differently, and which tests will change.
- Wait for an explicit "yes" before coding. Bug fixes that restore documented behaviour may proceed, but must be reported.
- New features still need the founder's approval to start (D-016 / blueprint rule).

