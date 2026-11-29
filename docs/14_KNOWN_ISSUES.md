# 14 — Known Issues

| Field | Value |
|---|---|
| **Purpose** | Register of open bugs, limitations, risks, and documentation gaps |
| **Current status** | Active |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [Development Progress](13_DEVELOPMENT_PROGRESS.md) |
| **Owner** | Tech Lead (TBD) |

---

## 1. Purpose

This document keeps known problems visible so that no one, human or AI, rediscovers or ignores them.

## 2. Current Status

No application bugs exist, because no application exists. The items below are project risks and gaps.

## 3. Issue Register

Severity: `Critical`, `High`, `Medium`, `Low`. Type: `Bug`, `Risk`, `Gap`, `Limitation`.

| ID | Type | Severity | Description | Impact | Mitigation / next step | Status | Raised |
|---|---|---|---|---|---|---|---|
| KI-001 | Gap | High | Product vision, scope, personas, and owners are unknown. Most docs are TBD. | Development cannot start safely | DIS-001, FND-001 | Open | 2026-11-29 |
| KI-002 | Risk | Medium | `main` branch is **not protected** [VERIFIED via GitHub API]. Direct pushes are technically possible. | Rule CR-005 relies on discipline only | FND-002 | Open | 2026-11-29 |
| KI-003 | Gap | Medium | The existing Supabase app is not described anywhere accessible to this repo (location, features, schema). | Risk of feature or data loss if it is replaced | DIS-002 (read-only, human-led) | Open | 2026-11-29 |
| KI-004 | Risk | Medium | No `.gitignore` existed, so secrets could be committed accidentally. | Credential exposure | FND-003: root and web `.gitignore` added | **Resolved** | 2026-11-29 |
| KI-005 | Gap | Low | Frappe was stated but not formally decided (D-003). | Rework | ARC-001: D-003 accepted 2026-11-29 | **Resolved** | 2026-11-29 |
| KI-007 | Risk | Medium | Three codebases (Frappe app, Next.js, Expo) plus ERPNext increase the effort to keep API contracts and permissions in sync. | Inconsistent behaviour between web and mobile | API-first design (D-009); decide repo structure (D-012); contract tests (Topic 17) | Open | 2026-11-29 |
| KI-008 | Gap | Low | Product Vision and Roadmap do not yet reflect the business context the founder gave (two-sided platform, Surat pilot). Scheduled for the end of the decision session. Requirements now include the auth requirements. | Docs temporarily inconsistent | DIS-003 | Open | 2026-11-29 |
| KI-009 | Gap | Medium | No SMS gateway: Mobile OTP login is "coming soon" and mobile numbers are stored **not verified**. Signup/login no longer depend on SMS (email OTP, D-020). | Unverified phone numbers | FEAT-002 / D-015 | Open | 2026-11-29 |
| KI-010 | Gap | High (launch blocker) | The Privacy Policy page is still a placeholder, but signup asks users to accept it. Terms & Conditions were published on 2026-11-29 from the founder's text. | Legal / compliance | FEAT-006: founder to supply the Privacy Policy text | Open (partly resolved) | 2026-11-29 |
| KI-011 | Limitation | Low | (Old design) Adding an email renamed the Frappe User (~5 s). No longer applies: Pet Parents sign up with a verified email, and email cannot be changed in the profile. Email change (with re-verification) is not built. | Users cannot change login email | Future feature if needed | **Resolved / obsolete** | 2026-11-29 |
| KI-012 | Bug | High | Frappe Cloud rejected the repo: `pyproject.toml` was in `backend/pyaarepets`, not at the root (reported by the founder). | Could not install on Frappe Cloud | App moved to the repo root (D-012); install and wheel build verified locally | **Resolved** | 2026-11-29 |
| KI-013 | Risk | Medium | Behind the Next.js proxy, Frappe sees plain HTTP and the Next host. Production must make sure the `sid` cookie is `Secure`, the site resolves from the forwarded host (`host_name`), and the real client IP reaches Frappe's rate limiter. | Cookie security, rate-limit accuracy | Address in the deployment design (D-005, Deployment Guide §5) | No longer applies: the React app is served by Frappe itself (D-022), so there is no proxy | **Resolved / obsolete** |
| KI-014 | Gap | Medium | Google login is implemented through Frappe but untested end to end, because no Google OAuth client is configured. | Unknown issues at first real use | FEAT-003 | Open | 2026-11-29 |
| KI-015 | Limitation | Low | Website users can technically edit their own Frappe `User` record (standard Frappe behaviour), including `mobile_no`. PyaarePets login does not depend on it, because OTP login resolves through the immutable Profile mobile number. | Data inconsistency | Consider restricting User self-edit | Open | 2026-11-29 |
| KI-016 | Risk | High | The app now declares Frappe 16 (D-018), but all tests so far ran on Frappe 15 / ERPNext 15. v16 compatibility was unverified. | Install or runtime errors on v16 | FEAT-008: fresh v16 site (Frappe 16.61.0 + ERPNext 16.61.0, Python 3.14) installed cleanly; backend suite 53/53 passed | **Resolved** | 2026-11-29 |
| KI-017 | Risk | Low | Login and signup tell the user whether an email is registered ("No Pet Parent account found" / "already exists"), so emails can be enumerated. Accepted for UX; rate limits apply. | Privacy | Revisit before scale; could switch to neutral messages | Open | 2026-11-29 |
| KI-018 | Limitation | Medium | Gmail sending limits (about 500 emails/day for a free Gmail account, more for Google Workspace) cap OTP emails. | OTP emails may stop at volume | Move to a transactional email service before launch | Open | 2026-11-29 |
| KI-019 | Limitation | Low | Frappe's email layout needs Frappe's built desk assets. In sandboxes where `bench build` could not run, `sendmail` fails (seen locally; Frappe Cloud builds assets). | Local dev only | Run `bench build`, or stub `sites/assets/assets.json` locally | Open | 2026-11-29 |
| KI-020 | Bug | High | Frappe Cloud error "pyproject.toml does not exist in app directory": Frappe Cloud builds the **`main`** branch, which only has the docs from PR #1. The app (`pyproject.toml`, `pyaarepets/`) is on `claude/laughing-fermat-1bivpw`. | Cannot install on Frappe Cloud | Merge the branch into `main` (PR, founder approval) **or** select the branch in Frappe Cloud | Open | 2026-11-29 |
| KI-021 | Bug | High | `send_otp` returned HTTP 500 when the outgoing mail server failed, because `sendmail(now=True)` sends inside the request on Frappe 16. Found by the e2e run with the test mail server stopped. | Signup/login broke on any SMTP hiccup | Fixed (FEAT-010): queue the email and send it in a background job (Frappe standard); verified 200 with mail down (queue "Not Sent", retried) and delivery with mail up | **Resolved** | 2026-11-29 |
| KI-022 | Limitation | Low | If `frontend/` is later hosted separately (e.g. Vercel), three config steps are needed (no rewrite): (1) build with `VITE_FRAPPE_URL=https://<frappe-site>`; (2) allow that origin in Frappe's CORS setting (`allow_cors`) and keep both on `*.pyaarepets.com` so the `sid` cookie is sent; (3) get Frappe's CSRF token without the Frappe-rendered page (e.g. a small endpoint), plus an SPA fallback rewrite on the host. | Planned move needs config work | Do when the move is decided (YAGNI now) | Open | 2026-11-29 |
| KI-023 | Limitation | Low | Frappe caches route rules (and 404s) in Redis. After changing `website_route_rules`, a `bench migrate` / `clear-cache` is required (Frappe Cloud does this on deploy). Seen locally when `/my-profile` returned 404 until the cache was cleared. | Stale routes after edits | Run migrate/clear-cache after route changes | Open | 2026-11-29 |
| KI-006 | Limitation | Low | The tracker lives in Markdown. Concurrent edits from parallel branches can conflict. | Merge conflicts | Consider GitHub Issues/Projects (Handbook §10) | Open | 2026-11-29 |

## 4. Pending Decisions

- Whether to mirror this register in GitHub Issues

## 5. Related Documents

[Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Decision Log](15_DECISION_LOG.md) · [Security](10_SECURITY_GUIDELINES.md)
