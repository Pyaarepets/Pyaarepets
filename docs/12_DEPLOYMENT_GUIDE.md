# 12 — Deployment Guide

| Field | Value |
|---|---|
| **Purpose** | Describes environments, local setup, and the release and rollback process |
| **Current status** | Draft. **Nothing has been deployed. No environments are defined.** |
| **Last updated** | 2026-11-29 |
| **Dependencies** | D-003 (stack), D-005 (hosting), [Security](10_SECURITY_GUIDELINES.md) |
| **Owner** | TBD (DevOps) |

---

## 1. Purpose

This document gives a repeatable, safe path from code to running system.

## 2. Current Status

- No deployment configuration, CI/CD, or environments exist [VERIFIED 2026-11-29].
- **AI agents must not deploy** (see [AGENTS.md](../AGENTS.md) S3).

## 3. Environments

| Environment | Purpose | URL | Hosting | Status |
|---|---|---|---|---|
| Local | Development | localhost | Developer machine | Not documented |
| Staging | Pre-release testing | TBD | TBD | Not created |
| Production | Live users | TBD | TBD | Not created |
| Existing Supabase app | Legacy (off-limits) | TBD | Supabase | Out of scope |

## 4. Local Development Setup (outline, to be validated once code exists)

1. Install the Frappe Bench prerequisites (Python, Node, MariaDB, Redis). Versions depend on the Frappe version (TBD).
2. `bench init <bench-dir> --frappe-branch <version-TBD>`
3. `bench get-app <this-repo-url>`. The app directory is not created yet.
4. `bench new-site <dev-site>` and `bench --site <dev-site> install-app <app>`
5. `bench start`

**Not yet validated.** Do not treat this as tested.

## 5. Release Process (proposed)

1. PR merged to `main` after review and green CI.
2. Tag the release (`vX.Y.Z`, SemVer) and update the [Changelog](16_CHANGELOG.md).
3. Deploy to staging, run smoke tests, and get Product Owner sign-off.
4. Back up production, deploy, run `bench migrate`, then run smoke tests.
5. Record the deployment in the Changelog.

## 6. Rollback

TBD (restore backup, redeploy the previous tag).

## 7. Pending Decisions

- D-005: Hosting (Frappe Cloud, self-hosted VPS, other)
- CI/CD pipeline
- Domain names

## 8. Related Documents

[System Architecture](04_SYSTEM_ARCHITECTURE.md) · [Security](10_SECURITY_GUIDELINES.md) · [Testing Strategy](11_TESTING_STRATEGY.md) · [Changelog](16_CHANGELOG.md)
