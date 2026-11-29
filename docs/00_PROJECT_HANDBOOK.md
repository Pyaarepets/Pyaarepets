# 00 — Project Handbook

| Field | Value |
|---|---|
| **Purpose** | Defines how the PyaarePets project is run: workflow, conventions, documentation standards, and governance |
| **Current status** | Active (v0.1). Team, tools, and cadence are TBD. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [README](../README.md), [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) |
| **Owner** | TBD |

---

## 1. Purpose

This handbook is the operating manual for PyaarePets. The documentation set in `docs/` is the **single source of truth** for all stakeholders and AI coding agents (Decision D-001).

## 2. Current Status

- Repository state on 2026-11-29 [VERIFIED]: one initial commit and a placeholder README. No application code.
- Phase 1 (documentation system) is in progress. See [Development Progress](13_DEVELOPMENT_PROGRESS.md), task `DOC-001`.

## 3. Project Facts

| Item | Value | Source |
|---|---|---|
| Project name | PyaarePets | [STATED] |
| GitHub repository | `Pyaarepets/Pyaarepets` | [VERIFIED] |
| Default branch | `main` (not protected as of 2026-11-29) | [VERIFIED] |
| Legacy system | Existing Supabase application, outside this repo | [STATED] |
| Stack | Frappe + ERPNext backend; Next.js web; React Native + Expo mobile (D-003, D-006–D-009) | Accepted |
| Product owner | TBD | — |
| Tech lead | TBD | — |
| Team members | TBD | — |
| Project management tool | This repository (`docs/13`); GitHub Issues usage TBD | — |
| Communication channels | TBD | — |
| Target launch date | TBD | — |

## 4. Roles & Responsibilities (People)

| Role | Responsibility | Person |
|---|---|---|
| Product Owner | Vision, priorities, acceptance | TBD |
| Technical Architect | Architecture, decision log | TBD |
| Lead Frappe Developer | DocTypes, server logic, code review | TBD |
| QA | Testing strategy and results | TBD |
| AI Agents | Implement scoped tasks under [AGENTS.md](../AGENTS.md) rules | Claude Code and others |

## 5. Branching & Workflow

- `main` is the integration branch. **No direct pushes.** All changes go through pull requests.
- Branch naming: `feature/<TASK-ID>-short-desc`, `fix/<TASK-ID>-short-desc`, `docs/<TASK-ID>-short-desc`. AI-session branches such as `claude/...` are also allowed.
- Every PR must reference a task ID from [Development Progress](13_DEVELOPMENT_PROGRESS.md) and must include the doc updates its change requires.
- Review and approval rules (number of reviewers, CODEOWNERS): **TBD**.
- Recommendation (pending): enable branch protection on `main`. Tracked as KI-002.

## 6. Commit Conventions

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <summary>  [TASK-ID]

types: feat | fix | docs | refactor | test | chore | ci
```

Example: `docs(handbook): add branching rules [DOC-001]`

## 7. Frappe Conventions (D-003 accepted 2026-11-29)

- Frappe app name: `pyaarepets` (repo root, D-012). Module: `PyaarePets`. Keep pure helpers in `pyaarepets/utils` (no Frappe import) and business logic in `pyaarepets/services`; API modules in `pyaarepets/api` stay thin.
- DocType names: Title Case, singular (for example `Pet`, not `Pets`).
- Field names: `snake_case`.
- Keep business logic in DocType controllers or service modules. Do not hard-code logic in client scripts.
- Make schema changes through DocType JSON committed to git, plus patches in `patches.txt`. Never make them directly in production.
- Every new DocType must be added to the [DocType Catalog](06_DOCTYPE_CATALOG.md) and the [Permissions matrix](07_ROLES_AND_PERMISSIONS.md).
- Whitelisted methods (`@frappe.whitelist()`) must be listed in the [API Documentation](08_API_DOCUMENTATION.md).

## 8. Documentation Standards

Every document **must** contain:

1. **Purpose**
2. **Current status**
3. **Last updated** date (YYYY-MM-DD)
4. **Relevant dependencies**
5. **Detailed information**
6. **Pending decisions**
7. **References to related documents**

Rules:

- Tag claims as **[VERIFIED]** (checked against the repo or a system), **[STATED]** (stakeholder said so), or **TBD**.
- Never record a feature as complete, a decision as accepted, or a test as passed without evidence.
- Update docs in the **same PR** as the change they describe.
- Status values for docs: `Draft`, `Active`, `Needs Review`, `Deprecated`.

## 9. Task Lifecycle

`Backlog → Ready → In Progress → In Review → Done` (or `Blocked` / `Cancelled`).

Testing status: `Not Started`, `Not Run`, `In Progress`, `Passed`, `Failed`, `N/A`.

A task is complete only when **Status = Done** and **Testing = Passed** (or `N/A` with a justification).

Every change must include automated tests (backend + React). The full suite must pass before and after the change, and changes to existing flows need founder confirmation first. See [CLAUDE.md §7–8](../CLAUDE.md).

## 10. Pending Decisions

- Team members and owners (all TBD)
- Use of GitHub Issues/Projects alongside `docs/13`
- PR review rules and branch protection
- Final Frappe app name

## 11. Related Documents

[README](../README.md) · [AGENTS.md](../AGENTS.md) · [Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Decision Log](15_DECISION_LOG.md) · [Security Guidelines](10_SECURITY_GUIDELINES.md)
