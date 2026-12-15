# 12 — Deployment Guide

| Field | Value |
|---|---|
| **Purpose** | Describes environments, local setup, and the release and rollback process |
| **Current status** | Draft. Local development setup has been validated (2026-11-29). **Nothing has been deployed. No staging or production exists.** |
| **Last updated** | 2026-12-15 |
| **Dependencies** | D-003, D-005 (hosting, pending), D-012, D-015, D-022, [Security](10_SECURITY_GUIDELINES.md) |
| **Owner** | TBD (DevOps) |

---

## 1. Purpose

This document gives a repeatable, safe path from code to running system.

## 2. Current Status

- A local development setup was validated during FEAT-001 (steps below).
- No deployment configuration, CI/CD, or environments exist. **AI agents must not deploy** (AGENTS.md S3).

## 3. Environments

| Environment | Purpose | URL | Hosting | Status |
|---|---|---|---|---|
| Local | Development | localhost:3000 (web), :8000 (Frappe) | Developer machine | Documented below |
| Staging | Pre-release testing | TBD | TBD (D-005) | Not created |
| Production | Live users | TBD | TBD (D-005) | Not created |
| Existing Supabase app | Legacy (off-limits) | TBD | Supabase | Out of scope |

## 4. Local Development Setup (validated 2026-11-29)

Prerequisites (Frappe 16, D-018): Python 3.14, Node 24, MariaDB 10.6+, Redis, `frappe-bench`, `yarn`. Run bench as a **non-root** user.

```bash
# 1. Bench with Frappe + ERPNext v16
bench init --frappe-branch version-16 frappe-bench
cd frappe-bench
bench get-app --branch version-16 erpnext

# 2. PyaarePets app (the repo root IS the Frappe app, D-012)
bench get-app https://github.com/Pyaarepets/Pyaarepets --branch <branch>
# or, for local editing: ln -s /path/to/Pyaarepets apps/pyaarepets
echo pyaarepets >> sites/apps.txt
./env/bin/pip install -e apps/pyaarepets

# 3. Dev site
bench new-site dev.localhost --install-app erpnext --install-app pyaarepets
# ERPNext is required (hooks.py required_apps): a site with only Frappe cannot run PyaarePets.
# Existing site without it: bench --site <site> install-app erpnext && bench --site <site> migrate
bench --site dev.localhost set-config developer_mode 1   # OTPs printed to console, not sent
bench --site dev.localhost set-config allow_tests true   # only if you run tests here
bench use dev.localhost
bench start                                              # Frappe on :8000

# 4. Web app
cd /path/to/Pyaarepets/web
cp .env.example .env.local        # FRAPPE_URL=http://127.0.0.1:8000
npm install
npm run dev                       # http://localhost:3000
```

Notes:

- Live chat (FEAT-021) needs Frappe's realtime server: `bench start` runs it (`node apps/frappe/socketio.js`, port 9000); Frappe Cloud runs it for you. The page served by Frappe tells the app the site name. With the Vite dev server, set `VITE_SITE_NAME=<site>` and `VITE_SOCKET_PORT=9000`.
- Chat phone alerts (Web Push, D-056) need: the `pywebpush` Python package (declared in `pyproject.toml`, installed by `bench get-app` / Frappe Cloud), a running background worker (`bench worker`), HTTPS (browsers allow push only on HTTPS or localhost) and outbound HTTPS to the browsers' push services (Google, Mozilla, Apple). The VAPID keys are created automatically on install/migrate and live in the database (Web Push Settings): keep them in backups, because new keys would stop every saved subscription.
- In-app notifications and emails are created by background jobs: run a worker (`bench start` does; with `bench serve` also run `bench worker`). The daily reminder job needs the scheduler (`bench --site <site> enable-scheduler`).
- For the e2e test, start the server with `PYTHONUNBUFFERED=1` when its output goes to a file (`E2E_OTP_LOG`), or the OTP line arrives late. The "delete my account" step needs a default outgoing Email Account (a local SMTP sink is enough).
- Before go-live: turn on Frappe two-factor login for staff roles (System Manager, Verifier, Support Team) (KI-025).
- In developer mode, the OTP appears in the `bench start` console as `[PyaarePets DEV ONLY] OTP for +91******3210 is 123456`.
- The React app (`frontend/`) is built by `bench build` (root `package.json` → `yarn build`). For hot reload: `cd frontend && yarn dev` (port 8080, proxies `/api` to the bench). After changing `website_route_rules`, run `bench --site <site> clear-cache` (KI-023).
- Frappe picks the site from the Host header. Locally, `bench use <site>` and `serve_default_site` make `localhost` resolve. In production, set `host_name` and DNS so the proxied host maps to the site (KI-013).
- In some sandboxed environments, `yarn install` for Frappe's desk assets fails if `codeload.github.com` is blocked. The API and tests still work without those assets; the Desk UI won't render.

## 4a. Frappe Cloud

- The repository follows the Frappe 16 `bench new-app` layout: `pyproject.toml`, `license.txt`, `pyaarepets/` (hooks.py, modules.txt, patches.txt, module folder with `.frappe` marker), CI workflows (FEAT-010).
- **Frappe Cloud builds the branch you select. The default is `main`.** If `main` does not contain `pyproject.toml`, you get "pyproject.toml does not exist in app directory" (KI-020).
- In Frappe Cloud → Bench Group → Apps → Add App, choose the GitHub repo and the **branch that contains the app**. `main` has only the initial README until a PR is merged. Use `claude/laughing-fermat-1bivpw` for trials, or merge first.
- Install ERPNext and PyaarePets on the site. Frappe Cloud's build runs `bench build`, which builds the React app; the pages are then live at the site's domain (`/`, `/sign-in`, `/signup`, `/my-profile`, `/terms`, `/privacy`).
- Verified locally on 2026-11-29: an editable install from the repo root, and a wheel build that contains only the `pyaarepets` package (no `web/`).

## 5. Production Checklist for Pet Parent Auth (FEAT-009)

| Item | Detail |
|---|---|
| Email (required) | Desk → **Email Account**: set up Gmail (or another SMTP) with **Enable Outgoing** and **Default Outgoing** ticked. OTP emails are sent through it. Without it, signup and login fail with "We could not send the verification email". Test by signing up with your own email. |
| Background workers | OTP emails are sent by a Frappe background job (`short` queue). Frappe Cloud runs workers by default; on self-hosted benches, `bench start`/supervisor must run workers and the scheduler. |
| After deploying this version | Run `bench --site <site> migrate` (Frappe Cloud does this on deploy). The patch moves any old "PyaarePets Profile" records into "Pet Parent". |
| SMS provider (mobile OTP, coming soon) | Choose and integrate (D-015). Store credentials in `site_config.json` or a secrets manager. Set `pyaarepets_sms_provider`. |
| developer_mode | **Must be off** on live sites. In developer mode the OTP is also printed to the server log. |
| `pyaarepets_dev_fixed_otp` | **Must not be set** |
| Email wording and logo | Desk → Email Template: "PyaarePets Verification Code", "PyaarePets Welcome Pet Parent", "PyaarePets Welcome Business" (HTML, Jinja: `{{ first_name }}`, `{{ otp }}`, `{{ minutes }}`, `{{ app_url }}`). Edits are kept across updates. Logo: Website Settings → App Logo. |
| Google login | Desk → Social Login Key → Google: client ID and secret, enable. Redirect URI: `https://<web-domain>/api/method/frappe.integrations.oauth2_logins.login_via_google`. Set site `host_name` to the web domain. Set **Sign ups: Allow** so new people can sign up with Google (Website Settings keeps sign-ups disabled for Frappe's own page). |
| Website Settings | "Disable Signup" stays checked (set on install) |
| Rate limiting | Frappe's limiter keys on the client IP. Make sure the real client IP is forwarded through any load balancer. |

## 6. Release Process (proposed)

1. PR merged to `main` after review and green CI (CI TBD).
2. Tag the release (`vX.Y.Z`) and update the [Changelog](16_CHANGELOG.md).
3. Deploy to staging, run e2e, and get Product Owner sign-off.
4. Back up production, deploy, run `bench migrate`, then smoke-test.

## 7. Rollback

TBD (restore backup, redeploy the previous tag).

## 8. Pending Decisions

- D-005: Hosting
- D-012: whether deployment requires splitting the Frappe app into its own repo
- CI/CD pipeline; domain names

## 9. Related Documents

[System Architecture](04_SYSTEM_ARCHITECTURE.md) · [Security](10_SECURITY_GUIDELINES.md) · [Testing Strategy](11_TESTING_STRATEGY.md) · [Changelog](16_CHANGELOG.md)
