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

- **Phase:** Pre-development. Founder decision session in progress (DIS-003). **No application code exists.**
- **Product:** a two-sided pet-care platform (B2C pet parents, B2B providers). Pilot in Surat, Gujarat.
- **Accepted stack:** Frappe + ERPNext backend (D-003, D-006); Next.js + TypeScript web (D-007); React Native + Expo mobile (D-008); shared secure API layer with consistent auth and permissions for web and mobile (D-009).
- **Pending:** hosting (D-005), Supabase future (D-004), ERPNext modules (D-010), API auth (D-011), repo structure (D-012).
- **Do not start application development** until the founder approves the finalised blueprint.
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
- [ ] Record the commands you ran and the actual test results. If tests were not run, write `Not run`.
- [ ] Add new bugs, limitations, or risks you found to `docs/14_KNOWN_ISSUES.md`.
- [ ] Update the `Last updated` date of every doc you edited.

## 5. Conventions

- Commit message format is in [Project Handbook §6](docs/00_PROJECT_HANDBOOK.md).
- Reference task IDs (for example `DOC-001`) in commits and PRs.
- Frappe conventions are in [Handbook §7](docs/00_PROJECT_HANDBOOK.md) and the [DocType Catalog](docs/06_DOCTYPE_CATALOG.md).

## 6. Commands

Build, test, and lint commands are **TBD**. No code exists yet. Add them here when they exist.
