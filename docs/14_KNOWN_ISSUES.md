# 14 — Known Issues

| Field | Value |
|---|---|
| **Purpose** | Register of open bugs, limitations, risks, and documentation gaps |
| **Current status** | Active |
| **Last updated** | 2026-12-12 |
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
| KI-024 | Gap | Medium | Admin consoles from the design (AD-01 to AD-11) are not React screens; staff use Frappe Desk (D-027). Desk assets could not be built in this sandbox (blocked GitHub download), so the Desk decision buttons were tested through the server method, not in a browser. | Staff UX differs from the design | Founder to confirm D-027; check the Service Provider form in Desk on a normal bench | Open | 2026-12-02 |
| KI-025 | Gap | Medium | Admin MFA (AD-01) relies on Frappe's built-in two-factor login, which is **not switched on** yet (System Settings → Enable Two Factor Auth, per role). | Staff accounts without 2FA | Turn on 2FA for System Manager, Verifier, Support Team before go-live | Open | 2026-12-02 |
| KI-026 | Gap | Medium | Uploaded files are type/size limited by Frappe but **not malware-scanned**; documents are served by Frappe's private-file permission, not short-lived signed links (design asks for both). | Risk from malicious uploads | Choose a scanning approach (e.g. ClamAV hook on File) | Open | 2026-12-02 |
| KI-027 | Gap | Low | Not built yet: Gujarati translation (draft only), language picker PUB-02, provider staff accounts PR-11 (deferred by design), verifier category assignment, "re-check on business name/address change", account deletion and data export (users contact support), feature flags, analytics charts. | Parts of the design are pending | Plan as follow-up tasks | Open | 2026-12-02 |
| KI-028 | Limitation | Low | The React bundle is one 530 kB file (162 kB gzipped). | Slower first load on weak networks | Route-level code splitting (React.lazy) | Open | 2026-12-02 |
| KI-029 | Limitation | Low | Checklist wording is a draft and consent is no longer stored (D-032); Terms/Privacy text and the grievance officer still need legal review. Previously: consent and checklist wording are drafts (legal review pending); grievance officer not named. | Not a compliance claim | Counsel review (handover FD-10, FD-17) | Open | 2026-12-02 |
| KI-030 | Risk | Low | A local Redis snapshot (`dump.rdb`) had been committed at the repo root before this work and one more in `pyaarepets/`. Both are now untracked and ignored, but they remain in git history. | Possible cache data (e.g. OTP state) in history | Purge from history if the repo becomes public | Open | 2026-12-02 |
| KI-031 | Limitation | Low | Enquiries are created through Frappe REST, which has no per-DocType rate limit (the old custom method allowed 20 an hour). | A user could send many enquiries | Add a rate check in Service Enquiry `before_insert` if abuse shows up | Open | 2026-12-03 |
| KI-032 | Gap | Low | Google sign-up needs the founder's Google keys (FEAT-003). New Google users finish on "Almost done" (account type, name, Terms). With sign-ups disabled in Website Settings, the Social Login Key must have **Sign ups: Allow**. | Google sign-up unavailable until keys are set | Set up the Social Login Key (Deployment Guide §5) | Open (partly fixed 2026-12-09) | 2026-12-03 |
| KI-033 | Limitation | Low | Mobile numbers are no longer collected (founder, 2026-12-09). The passport and enquiry "share phone" switches only share a number if one was stored earlier. | Providers usually can't see a parent's phone | Re-add mobile with SMS verification (D-015) | Open | 2026-12-09 |
| KI-034 | Limitation | Low | Existing Service Provider records keep their old single category as the only entry in Categories (patch); their old Services list is dropped (the rate card replaces it). | Old demo/test listings may need their rate card filled | None needed before launch (nothing deployed) | Open | 2026-12-09 |
| KI-035 | Limitation | Low | Email links and the logo use the site URL (`get_url`). The site's `host_name` must be the public domain, or links in emails point to the server's internal address. Emails from a local site link to localhost. | Wrong links in emails | Set `host_name` when deploying (Deployment Guide §5) | Open | 2026-12-09 |
| KI-036 | Bug (Frappe core) | Low | Deleting a User in Desk when a record the "Delete linked documents" dialog did not list still links to it fails with "SAVEPOINT process_linked_doc does not exist" instead of Frappe's real "Cannot delete … linked with …" message: Frappe 16's retry loop in `linked_with.delete_all_linked_docs` loses it. Fixed for Pet Parents (D-049: deleting the User deletes their pet data). Still happens for a user who owns a **Service Provider** (business) record. | Admins can't delete business users in one step | Delete the Service Provider first, or disable the User. What deleting a business user should do is a founder decision (asked 2026-12-10). Report the masking upstream to Frappe. | Open | 2026-12-10 |
| KI-037 | Bug | Medium | Help & support failed on the founder's older local site ("does not have doctype access … DocType", then "No module named frappe.core.doctype.issue" on create). Root cause: site setup, not app code: on that site ERPNext's Issue DocType was not loaded from ERPNext (old setup). Works on a site set up per the Deployment Guide (ERPNext installed before PyaarePets; `required_apps` enforces it). | Help & support unusable on that site | Set the site up per [Deployment Guide §4](12_DEPLOYMENT_GUIDE.md) (ERPNext installed, then `migrate`). No code change (founder, 2026-12-12) | Closed | 2026-12-12 |
| KI-006 | Limitation | Low | The tracker lives in Markdown. Concurrent edits from parallel branches can conflict. | Merge conflicts | Consider GitHub Issues/Projects (Handbook §10) | Open | 2026-11-29 |

## 4. Pending Decisions

- Whether to mirror this register in GitHub Issues

## 5. Related Documents

[Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Decision Log](15_DECISION_LOG.md) · [Security](10_SECURITY_GUIDELINES.md)
