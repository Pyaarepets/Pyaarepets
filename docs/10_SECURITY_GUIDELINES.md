# 10 — Security Guidelines

| Field | Value |
|---|---|
| **Purpose** | Security rules for code, data, credentials, environments, and AI agents |
| **Current status** | Active. The safety rules are in force; technical controls are TBD until code exists. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [AGENTS.md](../AGENTS.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md), [Deployment](12_DEPLOYMENT_GUIDE.md) |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document protects users, pet and owner data, and existing systems.

## 2. Current Status

- No secrets, `.env` files, or config files exist in the repository [VERIFIED 2026-11-29].
- There is no `.gitignore` yet. Adding one is tracked as task `FND-003`.

## 3. Mandatory Safety Rules (all contributors and AI agents)

| # | Rule |
|---|---|
| SEC-1 | **Do not modify the existing Supabase app** (code, schema, RLS policies, data, auth settings). |
| SEC-2 | **Do not access production databases** (Supabase or Frappe). |
| SEC-3 | **Do not deploy** without explicit human authorisation for that task. |
| SEC-4 | **Never commit or expose credentials**: API keys, Supabase service-role or anon keys, DB passwords, `site_config.json` secrets, `encryption_key`, SSH keys. |
| SEC-5 | **Do not push directly to `main`.** |
| SEC-6 | Use only synthetic or anonymised data in development and tests. |

## 4. Secrets Management

- Secrets live outside git: environment variables, `site_config.json` on the server, or a secrets manager (TBD).
- Required `.gitignore` entries (when created): `.env*`, `sites/*/site_config.json`, `*.pem`, `*.key`, `node_modules/`, `__pycache__/`.
- If a secret is committed by mistake: **rotate it immediately**, then purge it from history. Notify the owner (TBD).
- Recommended: enable GitHub secret scanning and push protection (TBD, repo setting).

## 5. Application Security (Frappe, applies once code exists)

- Enforce permissions server-side. Never rely on client scripts for access control.
- Every `@frappe.whitelist()` method must check permissions (`frappe.has_permission` or doc-level checks).
- Avoid raw SQL. If it is unavoidable, use parameterised `frappe.db.sql(query, values)`.
- No `allow_guest=True` without a Decision Log entry.
- Validate and sanitise file uploads. Use private files for personal data.

## 6. Data Protection

- Personal data categories (owner contact details, addresses, pet health records, payments): TBD.
- Applicable regulation: TBD. Depends on the target market; for example, India's DPDP Act 2023 may apply. This must be confirmed.
- Backup encryption and retention: TBD.

## 7. Incident Response

TBD (contacts, process).

## 8. Pending Decisions

- Secrets manager choice
- Regulatory scope
- Security review cadence

## 9. Related Documents

[AGENTS.md](../AGENTS.md) · [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md) · [Deployment](12_DEPLOYMENT_GUIDE.md) · [Known Issues](14_KNOWN_ISSUES.md)
