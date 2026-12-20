# 10 — Security Guidelines

| Field | Value |
|---|---|
| **Purpose** | Security rules for code, data, credentials, environments, and AI agents |
| **Current status** | Active. Safety rules in force. Auth controls implemented (§5a). |
| **Last updated** | 2026-12-20 |
| **Dependencies** | [AGENTS.md](../AGENTS.md), [Roles & Permissions](07_ROLES_AND_PERMISSIONS.md), [Deployment](12_DEPLOYMENT_GUIDE.md) |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document protects users, pet and owner data, and existing systems.

## 2. Current Status

- No secrets, `.env` files, or config files exist in the repository [VERIFIED 2026-11-29].
- A root `.gitignore` (and `frontend/.gitignore`) exclude `.env*`, `site_config.json`, keys, `node_modules` and build output (FND-003, done).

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
- Frappe keeps whatever a client sends in read-only fields. Fields that only the system fills (statuses, counters, review history, links set by code) are emptied on insert with `services.guards.clear_system_fields` and protected on update with `ensure_unchanged`. A record that points at another record (a pet, a health record) must check that the other record belongs to the same user or pet (BUG-003, BUG-004).
- Avoid raw SQL. If it is unavoidable, use parameterised `frappe.db.sql(query, values)`.
- No `allow_guest=True` without a Decision Log entry.
- Validate and sanitise file uploads. Use private files for personal data.

## 5a. Authentication Controls (FEAT-009: email OTP)

| Control | Detail |
|---|---|
| OTP storage | Only an HMAC-SHA256 of the code (keyed with the site encryption key, bound to the email **and** the purpose) is stored in Redis. It expires after 5 minutes and is single-use. A signup code cannot be used to log in. |
| OTP email | Sent through the Default Outgoing Email Account. Frappe **redacts the message body** from Email Queue after sending (verified: the code is not stored). The code is never returned by the API. |
| Brute force | 5 wrong attempts invalidate the OTP. Frappe IP rate limits apply to every guest endpoint (D-013). |
| Email abuse | 30 s resend cooldown and at most 5 codes per email per hour, plus IP rate limits |
| Enumeration | **Accepted trade-off:** login says "No account found for this email" (via the rate-limited `auth.account_exists`, called after a failed login), forgot password says "No account found" and signup says "already exists", which reveals whether an email is registered (KI-017). Mitigated by rate limits. |
| Staff accounts | Email OTP never logs into System Users or users without a Pet Parent record |
| Signup paths | Frappe website/OAuth self-signup is disabled on install. Email + OTP is the only way to create an account. |
| Sessions | Frappe's own HttpOnly `sid` cookie; the React app is served by Frappe (same origin) and sends Frappe's CSRF token on every request (D-022). No tokens in browser storage. The short-lived signup ticket lives in `sessionStorage` for up to 10 minutes. |
| Open redirects | `redirect_to` / `next` accept only relative paths (server and client) |
| Record access | End users can only read or write their own profile (`has_permission` and query conditions) |
| Dev-only behaviour | OTP logging and `pyaarepets_dev_fixed_otp` only work when `developer_mode` is on. Production must have it off. |
| Headers | The web app sends `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` and `Permissions-Policy`. A CSP is TBD. |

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
