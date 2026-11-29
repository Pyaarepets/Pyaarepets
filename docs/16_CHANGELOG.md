# 16 — Changelog

| Field | Value |
|---|---|
| **Purpose** | Human-readable record of notable changes, per release |
| **Current status** | Active. No releases yet. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [Development Progress](13_DEVELOPMENT_PROGRESS.md), [Deployment Guide](12_DEPLOYMENT_GUIDE.md) |
| **Owner** | Tech Lead (TBD) |

---

## 1. Purpose

This changelog follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and uses [Semantic Versioning](https://semver.org/) once releases begin.

## 2. Current Status

No application has been released. Versioning starts at the first release (TBD).

## 3. Entries

### [Unreleased]

#### Added
- **Login, signup and profile (FEAT-001)**. Not deployed anywhere.
  - Backend (Frappe app `pyaarepets` at the repo root):
    - Mobile + OTP signup and login, with OTPs held in the Frappe Redis cache.
    - `PyaarePets Profile` DocType and `Pet Parent` / `Service Provider` roles.
    - Profile APIs, plus password setup for Frappe's built-in email/password login.
    - Google login through Frappe Social Login Key.
  - Web (Next.js 15 in `web/`): home, `/login`, `/signup` and `/profile` pages, plus placeholder `/terms` and `/privacy`.
  - Tests: backend 34, web unit 29, browser e2e 12 steps.
- Root `.gitignore` (FND-003).
- Terms & Conditions page with the founder-supplied text (effective 29 November 2026). Signup now links to "Terms & Conditions".
- React component and page tests (Vitest + React Testing Library): 47 new tests. Web total: 93.
- Backend tests for install hooks, permission hooks, SMS modes, dev-only OTP, Google Social Login Key and password policy: 19 new tests. Backend total: 53.
- Mandatory testing and change-control rules in CLAUDE.md and AGENTS.md.

#### Fixed
- Frappe Cloud rejected the repository because `pyproject.toml` was not at the app root. The Frappe app now lives at the repository root (D-012, KI-012).
- Documentation system: `README.md` (rewritten), `CLAUDE.md`, `AGENTS.md`, and `docs/00`–`docs/16`, plus a documentation implementation report. Task `DOC-001`.

#### Changed
- Recorded accepted stack decisions D-003 (Frappe), D-006 (ERPNext), D-007 (Next.js + TS), D-008 (React Native + Expo) and D-009 (shared API layer). Updated architecture, README and agent rules. Task `DOC-002`.

### [0.0.0] - 2026-11-29

#### Added
- Initial commit with a placeholder `README.md` (`d77a313`).

## 4. Pending Decisions

- Release cadence and first version number

## 5. Related Documents

[Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Deployment Guide](12_DEPLOYMENT_GUIDE.md) · [Decision Log](15_DECISION_LOG.md)
