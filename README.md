# PyaarePets

| Field | Value |
|---|---|
| **Purpose** | Entry point for all humans and AI agents working on PyaarePets |
| **Current status** | Early development. Login, signup and profile are implemented and tested locally (FEAT-001), awaiting founder review. Nothing is deployed. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | None |
| **Owner** | TBD |

> **Source legend used across all docs**
> - **[VERIFIED]** — confirmed by inspecting this repository.
> - **[STATED]** — stated by the project stakeholder in the documentation brief; not yet verifiable in the repo.
> - **TBD** — unknown; must not be assumed.

---

## 1. What is PyaarePets?

PyaarePets is a **two-sided pet-care platform** [STATED by founder]:

- **B2C:** pet parents discover and book pet-care services.
- **B2B:** pet service providers manage their businesses, teams, appointments, schedules, inventory and analytics dashboards.

Rollout: **pilot in Surat, Gujarat**, then the rest of Gujarat, then other Indian states. Detailed scope, personas and business model are still being finalised; see [Product Vision](docs/01_PRODUCT_VISION.md).

## 2. Current State of the Repository [VERIFIED 2026-11-29]

| Path | What it is | Status |
|---|---|---|
| `pyproject.toml`, `pyaarepets/` | Custom Frappe app at the repo root (required by Frappe Cloud): Pet Parent email-OTP signup and login, profile APIs, `Pet Parent` DocType (Frappe 16) | Implemented, tested locally |
| `frontend/` | React website (Doppio + frappe-react-sdk), built by `bench build` and served by Frappe at pyaarepets.com | Implemented, tested locally |
| `mobile/` | React Native + Expo app | Not started |
| `docs/` | Project documentation (source of truth) | Active |

There is no CI, no deployment and no staging or production environment yet. An SMS gateway and Google OAuth credentials are still needed before launch (see [Known Issues](docs/14_KNOWN_ISSUES.md)).

## 3. Accepted Technology Stack (founder decisions, 2026-11-29)

| Layer | Technology | Decision |
|---|---|---|
| Backend | Frappe Framework + ERPNext (+ custom PyaarePets app) | D-003, D-006 |
| Web app | Next.js (React + TypeScript), responsive, mobile-first | D-007 |
| Mobile apps | React Native + Expo (Android + iOS) | D-008 |
| Communication | Frappe REST + custom secure APIs, shared by web and mobile | D-009 |

Still pending: hosting, the Supabase app's future, ERPNext module selection, API authentication and repo structure. See the [Decision Log](docs/15_DECISION_LOG.md).

Development beyond login, signup and profile waits for the founder to approve the finalised blueprint (D-016).

### Existing Supabase app [STATED]

An existing Supabase application lives outside this repository. It **must not be modified**, and its production database **must not be accessed**.

## 4. Documentation Map

| # | Document | Purpose |
|---|---|---|
| — | [CLAUDE.md](CLAUDE.md) | Operating rules for Claude Code agents |
| — | [AGENTS.md](AGENTS.md) | Operating rules for all other AI coding agents |
| 00 | [Project Handbook](docs/00_PROJECT_HANDBOOK.md) | How the project runs: workflow, conventions, governance |
| 01 | [Product Vision](docs/01_PRODUCT_VISION.md) | Why the product exists, for whom |
| 02 | [Product Roadmap](docs/02_PRODUCT_ROADMAP.md) | Phases and milestones |
| 03 | [Requirements](docs/03_REQUIREMENTS.md) | Functional and non-functional requirements |
| 04 | [System Architecture](docs/04_SYSTEM_ARCHITECTURE.md) | Components, integrations, tech stack |
| 05 | [Database Design](docs/05_DATABASE_DESIGN.md) | Data model and migration from Supabase |
| 06 | [DocType Catalog](docs/06_DOCTYPE_CATALOG.md) | Every Frappe DocType and its fields |
| 07 | [Roles & Permissions](docs/07_ROLES_AND_PERMISSIONS.md) | Roles and the permission matrix |
| 08 | [API Documentation](docs/08_API_DOCUMENTATION.md) | REST and whitelisted method endpoints |
| 09 | [UI/UX Guidelines](docs/09_UI_UX_GUIDELINES.md) | Design system and UX rules |
| 10 | [Security Guidelines](docs/10_SECURITY_GUIDELINES.md) | Secrets, data protection, safety rules |
| 11 | [Testing Strategy](docs/11_TESTING_STRATEGY.md) | Test levels, tooling, recording results |
| 12 | [Deployment Guide](docs/12_DEPLOYMENT_GUIDE.md) | Environments and release process |
| 13 | [Development Progress](docs/13_DEVELOPMENT_PROGRESS.md) | **The task tracker** |
| 14 | [Known Issues](docs/14_KNOWN_ISSUES.md) | Open bugs, risks, limitations |
| 15 | [Decision Log](docs/15_DECISION_LOG.md) | Architecture/product decision records |
| 16 | [Changelog](docs/16_CHANGELOG.md) | Notable changes per release |

## 5. Getting Started (Developers)

See [Deployment Guide §4](docs/12_DEPLOYMENT_GUIDE.md) for the validated local setup (Frappe + ERPNext bench and the Next.js app), and [Testing Strategy](docs/11_TESTING_STRATEGY.md) for how to run the tests.

## 6. Contributing

1. Read [CLAUDE.md](CLAUDE.md) or [AGENTS.md](AGENTS.md) (for AI agents), then the [Project Handbook](docs/00_PROJECT_HANDBOOK.md).
2. Pick or create a task in [Development Progress](docs/13_DEVELOPMENT_PROGRESS.md).
3. Work on a feature branch. **Never push directly to `main`.**
4. Update the documentation in the same PR as the change.

## 7. Pending Decisions

See [Decision Log](docs/15_DECISION_LOG.md) → *Pending Decisions*.

## 8. License

TBD. No license file exists.
