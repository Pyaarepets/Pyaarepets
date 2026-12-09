# CLAUDE.md — Instructions for Claude Code

| Field | Value |
|---|---|
| **Purpose** | Mandatory operating rules for Claude (Claude Code) working in this repository |
| **Current status** | Active |
| **Last updated** | 2026-12-09 |
| **Dependencies** | [README.md](README.md), [AGENTS.md](AGENTS.md), [Project Handbook](docs/00_PROJECT_HANDBOOK.md) |

> These rules are the same as the ones in [AGENTS.md](AGENTS.md). If the two files ever disagree, **AGENTS.md is the source of truth** and this file must be fixed.

---

## 1. Project Snapshot (keep current)

- **Phase:** Early development. Pet Parent auth/profile (FEAT-001, FEAT-009) and the design v3.1 screens + backend (FEAT-013: pets, health records, reminders, passport, find care, enquiries, provider application and inbox, support) the FEAT-014 refactor (REST first, account types, breed/service masters, rate card) and the FEAT-015 review round (password sign-up, code reset, multi-category businesses) are implemented and tested locally on Frappe 16, awaiting founder review. **Nothing is deployed.** The founder decision session (DIS-003) is paused.
- **Product:** a two-sided pet-care platform (B2C pet parents, B2B providers). Pilot in Surat, Gujarat.
- **Framework version: Frappe 16 + ERPNext 16** (Python 3.14, Node 24). `pyproject.toml` declares `frappe >=16.0.0,<17.0.0`. Write all code for Frappe 16 APIs.
- **Accepted stack:** Frappe + ERPNext backend (D-003, D-006); React + TypeScript web app in `frontend/` (Doppio + `frappe-react-sdk`), **served by Frappe at pyaarepets.com** (D-022, supersedes D-007's Next.js/Vercel); React Native + Expo mobile (D-008); shared secure API layer with consistent auth and permissions for web and mobile (D-009).
- **Auth (D-020, D-033, D-037 to D-039):** sign-up = Google, or **email + 6-digit code**, then account type (Pet Parent / pet-care business), name and password (Google: no password). No mobile number for now. One login for both: Google (Social Login Key) or Frappe email/password. Forgot password = emailed 6-digit code, then Frappe's reset key and `update_password`. Terms are accepted on the sign-up page only (not stored, D-032).
- **Pet Parent DocType (D-019):** `Pet Parent` (naming `PP-.YYYY.-.#####`) is linked 1:1 to a Frappe `User`; it is for Pet Parents **only**. Businesses use the **Service Provider** DocType (role Service Provider); a user can be both. Follow Frappe 16 conventions: typed controllers, `IntegrationTestCase`/`UnitTestCase`, DocType tests in the DocType folder, record-level permission hooks.
- **Pending:** hosting (D-005), Supabase future (D-004), ERPNext modules (D-010), SMS gateway (D-015). Provisional and awaiting founder review: guest OTP endpoints (D-013).
- **Approved development:** FEAT-001 (auth/profile, D-016), FEAT-013 (design v3.1 screens + their backend, D-026) and FEAT-014 (REST-first refactor, account types, breed/service masters, rate card; D-031 to D-036). Anything beyond these still needs founder approval.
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
# React app, from frontend/
yarn test && yarn typecheck && yarn lint && yarn build
# End-to-end (local Frappe dev site serving the built React app)
E2E_OTP_LOG=<frappe console log> yarn test:e2e
# Frappe PR checks (before every commit)
pre-commit run --all-files && semgrep --config <frappe/semgrep-rules>/rules
```

Local setup: [Deployment Guide §4](docs/12_DEPLOYMENT_GUIDE.md).

## 7. Testing Policy (founder rule, 2026-11-29). MANDATORY

1. **Every change ships with automated tests.** That covers new features, bug fixes and UI changes:
   - Backend (Frappe): unit and/or integration tests in `pyaarepets/tests/` for every API, DocType rule, permission and service function.
   - Web (React): component/page tests with Vitest + React Testing Library in `frontend/src/**/__tests__/` (Frappe faked with MSW) for every page, component, form validation, API call and redirect.
   - User flows: extend the browser e2e test (`frontend/e2e/`) when a flow changes.
2. **Confirm "working" before changing anything.** Run the full suite first and report the baseline (for example "backend 53/53, web 93/93, e2e 12/12 passing"). If the baseline is not green, stop and report before making changes.
3. **Confirm "working" after the change.** Run the full suite again and report the real results in the reply and in `docs/13` (Testing Log).
4. **Never delete, skip or weaken a test to make it pass.** If a test must change because behaviour changed, say so explicitly and get approval (rule 8).
5. Never record a test as passed unless it was actually run.

## 8. Change-Control Policy (founder rule, 2026-11-29). MANDATORY

- **Any change to an existing, working flow must be described to the founder and confirmed _before_ it is implemented.** "Existing flow" includes signup, login, profile, Terms text, and anything else marked implemented in `docs/13`.
- The description must say what changes, why, what the user will see differently, and which tests will change.
- Wait for an explicit "yes" before coding. Bug fixes that restore documented behaviour may proceed, but must be reported.
- New features still need the founder's approval to start (D-016 / blueprint rule).

## 9. Frappe Standards Policy (founder rule, 2026-11-29). MANDATORY

Use Frappe's standard way for everything. Do not invent a parallel mechanism when Frappe has one.

1. **Repository and app layout** follow Frappe 16 `bench new-app`: `pyproject.toml` (with `[tool.bench.frappe-dependencies]`), `license.txt`, the full `hooks.py` template, `modules.txt`, `patches.txt`, `.pre-commit-config.yaml`, `.editorconfig`, `.eslintrc`, the Frappe `.gitignore`, and `.github/workflows/ci.yml` + `linter.yml`. Do not remove or rename these.
2. **DocTypes are created and changed through Frappe** (Desk or the DocType API on a developer-mode site), so Frappe writes the `.json`, `.py`, `.js` and test boilerplate and the typed-fields block (`export_python_type_annotations = True`). Never hand-write DocType JSON. Use Frappe's file headers and test template (`IntegrationTestCase` / `UnitTestCase`, `EXTRA_/IGNORE_TEST_RECORD_DEPENDENCIES`).
3. **Use Frappe built-ins**:
   - Naming: Naming Series.
   - Data and permissions: `User`, roles, DocPerm, plus `has_permission` / `permission_query_conditions` hooks.
   - Infrastructure: `frappe.cache`, `frappe.rate_limiter`, `frappe.sendmail` + Email Queue, `frappe.enqueue` for background work.
   - Sessions and passwords: `LoginManager` sessions, `frappe.utils.password`.
   - Other: Social Login Key, patches for data migrations, `_()` for user-facing text.
4. **Before every commit**, run Frappe's PR checks locally:
   - `pre-commit run --all-files`, which must pass;
   - Frappe semgrep rules (`semgrep --config <frappe/semgrep-rules>/rules`), which must report 0 findings.
   - Only add a `# nosemgrep: <rule>` marker the way Frappe core does, after a recorded review (e.g. guest endpoints → D-013).
5. The React app in `frontend/` follows the React structure rule (§12) and must not break `bench get-app` / `bench build`.

## 10. Frappe Commands Only for Creating Files and Folders (founder rule, 2026-11-29). MANDATORY

- **Create every Frappe file or folder with Frappe's own commands or tools, never by hand**, so the structure, boilerplate, headers and coding standard are exactly Frappe's:
  - New app → `bench new-app`.
  - New module → Frappe "Module Def" (Desk, or the API on a developer-mode site).
  - New DocType, Report, Page, Print Format, Web Form, Workspace and similar → create them in Desk or through Frappe's API on a **developer-mode** site, so Frappe writes the files.
  - New patch → `bench create-patch`.
  - Front-end / web pages → the Frappe-provided command or tool for it.
- If no Frappe command exists for something, **stop and ask the founder** before creating it another way.
- After Frappe generates a file, add logic inside the generated structure. Never rewrite or replace the generated boilerplate.

## 11. Ask Before New Decisions (founder rule, 2026-11-29). MANDATORY

- Before any **new** product, architecture, hosting, framework, URL, structure or tooling decision, **ask the founder first**: short options, a recommendation and the trade-offs.
- Do not build on an assumption, even if it seems obvious (e.g. hosting the website on Vercel when Frappe already serves `pyaarepets.com`). Rework costs more than a question.

## 12. Code Quality and React Structure (founder rule, 2026-11-29). MANDATORY

**KISS, DRY, YAGNI.** Keep code simple, readable and proper. Do not over-engineer.

- **KISS:** prefer the plainest solution that works. No abstractions "for later", no clever indirection.
- **DRY:** no duplicated logic. Shared logic lives in one place (backend `services/` and `utils/`; front-end `src/lib/` and `src/components/`; test helpers in `pyaarepets/tests/utils.py` and `frontend/src/test/`).
- **YAGNI:** do not add code, settings or files that nothing uses yet. Remove dead code (with its tests) instead of keeping it "for the future".
- No extra or duplicate checks: validate once on the client for user experience, and once on the server as the source of truth.

**React app (`frontend/`, generated by Doppio). Feature folders (D-024).** Use only this structure:

```
frontend/src/
  App.tsx            FrappeProvider + router + routes (one route per page)
  main.tsx           entry (generated)
  features/<feature>/          one folder per feature (auth, profile, home, legal, …)
    api.ts                     that feature's backend calls (frappe-react-sdk hooks) and types
    components/                components used only by this feature
    pages/                     the feature's routes; thin: page logic + composition only
    __tests__/                 the feature's tests
  components/        shared UI used by several features (ui.tsx, AuthShell, Logo) + __tests__/
  lib/               shared helpers only (frappe.ts SDK helpers, errors, validation, navigation, cx, usePageTitle)
  test/              test setup and helpers (MSW fake Frappe server, render/hook wrappers)
```

- Backend calls live in **the owning feature's `api.ts`**, never in one global file. Only truly shared SDK helpers go in `lib/frappe.ts`.
- A component moves to `components/` only when a second feature needs it (YAGNI).
- **All backend calls go through `frappe-react-sdk`** (via each feature's `api.ts` and the shared helpers in `lib/frappe.ts`): Frappe REST `/api/resource/...` for plain reads/writes, `/api/method/...` for actions. No direct `fetch`/axios calls.
- **Keep it movable:** never hard-code the backend host. `VITE_FRAPPE_URL` (empty = same origin) is the only switch, so the app can later move to separate hosting (e.g. Vercel) without code changes. The remaining steps for that are listed in KI-022.

## 13. SEO and Public Pages (founder decision D-023)

- **Public, SEO-relevant pages** (home, service pages, provider profiles, blog) are built as **Frappe server-rendered web pages**: `www/` pages, or DocTypes with `has_web_view` and `route`. Use Frappe's built-in meta tags and `sitemap.xml`.
- **Logged-in / interactive pages** (login, signup, my-profile, and later bookings) stay in the React app.
- Private pages must not be indexed.

## 14. Fix Root Causes, Never Symptoms (founder rule, 2026-11-29). MANDATORY

- **Never fix only the visible issue.** Find the root cause and fix it correctly and permanently. No temporary patches, workarounds or "quick fixes".
- If the root cause is outside the code (site configuration, credentials, hosting), say so plainly and give the founder the exact steps to fix it there. Also fix whatever in our code made the problem silent or confusing.
- Every fix ships with a test that reproduces the original problem (§7).


## 15. UI and Flow Approval First (founder rule, 2026-11-29). MANDATORY

- **Before building or changing any screen, show the founder the flow and the UI first and wait for an explicit "yes".** No UI code before that approval.
- Present it in this order:
  1. **Flow**: step by step, what the user does and what they see after each step (including errors, empty and loading states).
  2. **UI**: a simple text mock-up of each screen: every heading, field, button, link and message with its exact wording.
  3. **What changes** compared with today, and which tests will change.
- Build only what was approved. If something new comes up while building, stop and ask again.
- After building, show the result (screenshots) so the founder can confirm it matches.

## 16. Coding Rules for All Code (founder rule, 2026-12-03). MANDATORY

1. **Components, no duplication.** Build screens from shared components (`components/ui.tsx`, `QuickLink`, `ChipGroup`, `FileButton`, `AppShell`/`TopBar`/`PageBody`) and shared hooks (`lib/frappe.ts`: `useDocList`, `useDoc`, `useDocActions`, `useGetMethod`, `usePostMethod`, `useUpload`). If markup or logic appears twice, extract it.
2. **Consistent everywhere.** Same layout, spacing, wording, empty/loading/error states and validation messages on every screen; design tokens only (no ad-hoc colours).
3. **Fast and clean.** No database calls in loops; batch reads (`get_all` with `in` filters, grouped queries); store derived values the UI lists need (e.g. Pet summary); one request per screen where possible; no unused code.
4. **Short, standard comments.** A one-line docstring saying what a module/function does and why anything surprising happens; no narration, no design-ID references.
5. **REST first, Frappe standard.** Plain reads/writes use `/api/resource` with permission hooks narrowing records; whitelisted methods only for actions; every `@frappe.whitelist` has `methods=[...]` and typed parameters; `has_permission` returns True/False; follow github.com/frappe/skills (code-style, frappe-app-dev, frappe-code-review).
6. **No `ignore_permissions`.** Give roles the right DocPerms and let hooks and field guards protect data. Only exceptions: inserting the User at sign-up (a visitor has no permissions) and granting the Service Provider role (users can't edit their own roles). Install hooks and patches run as Administrator and don't need it either.
7. **Clear errors.** Duplicate email/mobile and "already registered as Pet Parent / business" messages must say exactly what to do next.
8. **Address:** State is a dropdown (India Compliance's state list), City is free text.

## 17. Working Efficiently (founder rule, 2026-12-03). MANDATORY

Spend tokens on output, not on reading.

1. Read only what the task needs: `grep`/`sed -n` ranges instead of whole files; text extraction instead of images or PDFs page by page; the docs listed in §2 only as far as the task needs them.
2. Don't re-read files you just wrote or that haven't changed; batch related edits into one script or one write.
3. While iterating, run only the affected tests; run the full suites once before (baseline) and once after.
4. Plan once, then build; ask the founder only when a decision is genuinely theirs (§8, §11, §15), bundling questions into one message.
5. Keep replies short: what changed, test results, decisions needed.

