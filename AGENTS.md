# AGENTS.md — Instructions for AI Coding Agents

| Field | Value |
|---|---|
| **Purpose** | Canonical operating rules for every AI coding agent (Codex, Copilot, Cursor, Claude, and others) |
| **Current status** | Active |
| **Last updated** | 2026-12-09 |
| **Dependencies** | [README.md](README.md), [Project Handbook](docs/00_PROJECT_HANDBOOK.md) |
| **Related** | [CLAUDE.md](CLAUDE.md) mirrors these rules for Claude Code |

---

## 1. Project Snapshot

| Item | Value | Source |
|---|---|---|
| Phase | Early development: FEAT-001 (auth/profile) implemented and tested locally, awaiting founder review; nothing deployed; DIS-003 paused | [VERIFIED] |
| Product | Two-sided pet-care platform (B2C pet parents, B2B providers); pilot in Surat, Gujarat | [STATED by founder] |
| Application code | Frappe app at the repo root (`pyproject.toml`, `pyaarepets/`); React app in `frontend/` (Doppio, `frappe-react-sdk`), built by `bench build` and served by Frappe. No mobile app yet. | [VERIFIED] |
| Auth | Sign-up = Google, or email + 6-digit code (Default Outgoing Email Account) then account type, name and password; login = Google or Frappe email/password; forgot password = emailed code then Frappe reset key; no mobile for now (D-020, D-037 to D-039) | Accepted |
| Pet Parent | `Pet Parent` DocType linked 1:1 to Frappe User, Pet Parents only; Service Provider gets its own DocType later; login shows a Pet Parent / Service Provider switch with Service Provider "coming soon" (D-019, D-021) | Accepted |
| Backend | Frappe Framework **16** + ERPNext **16** (D-003, D-006, D-018); Python 3.14, Node 24 | Accepted |
| Web frontend | React + TypeScript SPA in `frontend/`, served by Frappe at the site's main URLs (`/`, `/sign-in`, `/signup`, `/onboarding`, `/home`, `/pets`, `/care`, `/business`, … see `hooks.py`); Desk at `/app` for staff (D-022, D-027) | Accepted |
| Mobile | React Native + Expo, Android + iOS (D-008) | Accepted |
| API layer | Shared Frappe REST + custom secure APIs; consistent auth and RBAC for web and mobile (D-009) | Accepted |
| Application development | FEAT-001 (auth/profile, D-016), FEAT-013 (design v3.1 screens + backend, D-026) and FEAT-014 (REST-first refactor, account types, rate card; D-031 to D-036) are approved. Anything beyond them still needs founder approval. | Policy |
| Legacy system | Existing Supabase app, outside this repo, read-only to everyone here | [STATED] |
| Production access | None granted to agents | Policy |

## 2. Mandatory Onboarding Sequence

Before writing any code or docs, read the following, in this order:

1. `README.md`
2. `AGENTS.md` (or `CLAUDE.md` for Claude Code)
3. `docs/00_PROJECT_HANDBOOK.md`
4. `docs/13_DEVELOPMENT_PROGRESS.md`: current task statuses
5. `docs/04_SYSTEM_ARCHITECTURE.md`: existing architecture
6. `docs/15_DECISION_LOG.md`: accepted and pending decisions
7. Any domain doc relevant to the task (05–12)

**Rule: Never assume an unfinished feature is complete.** Only a tracker row with `Status = Done` and `Testing = Passed`, backed by code in the repo, counts as complete.

## 3. Safety Rules

| # | Rule |
|---|---|
| S1 | Do not modify the existing Supabase app, its schema, or its data. |
| S2 | Do not connect to or query any production database. |
| S3 | Do not deploy to any environment (dev, staging, or prod) unless a human explicitly authorises it for that specific task. |
| S4 | Never expose credentials. Do not commit `.env`, `site_config.json` secrets, keys, or tokens. Do not echo them in logs or PRs. |
| S5 | Never push directly to `main`. Use branches named per [Handbook §5](docs/00_PROJECT_HANDBOOK.md). |
| S6 | Do not open PRs, merge, or approve unless a human asks you to. |
| S7 | Do not fabricate. Unknown information is written as **TBD**. Test results are recorded only when the tests were actually run. |
| S8 | Do not start application development (Frappe, React, or Expo) beyond what the founder has explicitly approved (currently FEAT-001, FEAT-013, FEAT-014; see §1). |
| S11 | **Tests are mandatory.** Every change ships with backend and React tests. Run the full suite before the change (baseline "working") and after it, and report both. Never delete, skip or weaken tests to pass. Details: CLAUDE.md §7. |
| S12 | **Change control.** Any change to an existing, working flow must be described to the founder and confirmed **before** implementation. Details: CLAUDE.md §8. |
| S13 | **Frappe standards only.** Keep the `bench new-app` layout, create and modify DocTypes through Frappe (never hand-written JSON), use Frappe built-ins (Naming Series, sendmail + Email Queue, enqueue, cache, rate_limiter, permission hooks, patches), and run pre-commit + Frappe semgrep before committing. Details: CLAUDE.md §9. |
| S14 | **Frappe commands only.** Create Frappe files and folders only with Frappe's commands or tools (`bench new-app`, Desk / developer-mode API for DocTypes and other documents, `bench create-patch`, Frappe's front-end tooling). Never hand-create them. If no Frappe command exists, ask the founder first. Details: CLAUDE.md §10. |
| S15 | **Ask before new decisions.** Any new product, architecture, hosting, framework, URL, structure or tooling decision must be put to the founder (options + recommendation) **before** building. Details: CLAUDE.md §11. |
| S16 | **KISS, DRY, YAGNI.** Simple, readable code; no duplication; no unused code or speculative features. React code uses feature folders (`frontend/src/features/<feature>/{api.ts, components/, pages/, __tests__/}`); each feature's backend calls are in its own `api.ts` via `frappe-react-sdk`. Public SEO pages are Frappe server-rendered pages (D-023). Details: CLAUDE.md §12. |
| S17 | **Fix root causes, never symptoms.** No temporary patches. If the cause is configuration outside the code, give the founder the exact steps and still fix whatever in our code hid the problem. Details: CLAUDE.md §14. |
| S18 | **UI and flow approval first.** Before building or changing any screen, give the founder the step-by-step flow and a text mock-up with exact wording, and wait for an explicit "yes". Build only what was approved; show screenshots after. Details: CLAUDE.md §15. |
| S19 | **Coding rules for all code.** Build UI from shared components (no duplicated markup or logic); keep screens and wording consistent; write fast code (no queries in loops, batch reads, one request per screen where possible); keep comments short, standard and correct (backend and frontend); use Frappe's REST API (`/api/resource`) for plain reads/writes and whitelisted methods only for actions; follow Frappe's coding standard (github.com/frappe/skills: typed `@frappe.whitelist(methods=[...])`, `has_permission` returns True/False); never use `ignore_permissions` (only exceptions: creating the User at sign-up, granting the Service Provider role); give clear messages for duplicates (email, mobile, "already registered as …"). Details: CLAUDE.md §16. |
| S20 | **Work token-efficiently.** Read only what the task needs (grep/sed ranges, not whole files; text, not screenshots), batch edits, avoid re-reading unchanged files, run targeted tests while iterating and the full suite once before and once after, and keep replies short. Details: CLAUDE.md §17. |
| S10 | Never enable `developer_mode` or `pyaarepets_dev_fixed_otp` outside local development. They expose OTPs. |
| S9 | Business rules and permissions are enforced in the backend. Web and mobile clients must use the shared APIs (D-009). |

## 4. Definition of Done for Any Agent Task

1. Code and docs are committed on a non-`main` branch.
2. `docs/13_DEVELOPMENT_PROGRESS.md` row is updated (status, dates, testing status, commit/PR link).
3. `docs/16_CHANGELOG.md` `[Unreleased]` is updated if the change is notable.
4. Affected technical docs are updated (05, 06, 07, 08, and so on).
5. Decisions are recorded in `docs/15_DECISION_LOG.md`.
6. Tests were written for the change; the full suite was run before (baseline) and after; actual outcomes are recorded in the tracker's *Testing Log* (S11).
7. New issues or risks are logged in `docs/14_KNOWN_ISSUES.md`.

## 5. When Information Is Missing

Stop and ask the human, or proceed with the item explicitly marked **TBD** and logged as a pending decision. Never fill gaps with assumptions that look like facts.
