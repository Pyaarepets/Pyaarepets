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
| KI-004 | Risk | Medium | No `.gitignore` exists. Secrets could be committed accidentally once development starts. | Credential exposure | FND-003 | Open | 2026-11-29 |
| KI-005 | Gap | Low | Frappe was stated but not formally decided (D-003). | Rework | ARC-001: D-003 accepted 2026-11-29 | **Resolved** | 2026-11-29 |
| KI-007 | Risk | Medium | Three codebases (Frappe app, Next.js, Expo) plus ERPNext increase the effort to keep API contracts and permissions in sync. | Inconsistent behaviour between web and mobile | API-first design (D-009); decide repo structure (D-012); contract tests (Topic 17) | Open | 2026-11-29 |
| KI-008 | Gap | Low | Product Vision, Requirements and Roadmap do not yet reflect the business context the founder gave (two-sided platform, Surat pilot). Scheduled for the end of the decision session. | Docs temporarily inconsistent with README/Architecture | DIS-003 | Open | 2026-11-29 |
| KI-006 | Limitation | Low | The tracker lives in Markdown. Concurrent edits from parallel branches can conflict. | Merge conflicts | Consider GitHub Issues/Projects (Handbook §10) | Open | 2026-11-29 |

## 4. Pending Decisions

- Whether to mirror this register in GitHub Issues

## 5. Related Documents

[Development Progress](13_DEVELOPMENT_PROGRESS.md) · [Decision Log](15_DECISION_LOG.md) · [Security](10_SECURITY_GUIDELINES.md)
