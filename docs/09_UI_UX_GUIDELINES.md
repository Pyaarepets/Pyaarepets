# 09 — UI/UX Guidelines

| Field | Value |
|---|---|
| **Purpose** | Defines the design system, branding, and UX rules for all PyaarePets interfaces |
| **Current status** | Draft. **No brand assets or designs exist in the repository.** |
| **Last updated** | 2026-12-15 |
| **Dependencies** | [Product Vision](01_PRODUCT_VISION.md) personas, frontend decision in [Architecture](04_SYSTEM_ARCHITECTURE.md) |
| **Owner** | TBD (Design) |

---

## 1. Purpose

This document keeps every screen consistent, whether built by humans or AI agents.

## 2. Current Status

No logos, colour palette, typography, wireframes, or design files have been provided [VERIFIED]. The existing Supabase app's UI may contain established branding. That is **TBD** and needs a human review.

## 3. Brand

| Item | Value |
|---|---|
| Logo | TBD |
| Primary / secondary colours | **Provisional** (FEAT-001): brand orange `#f05d23` scale, ink `#1d1a26`, cream background `#fffaf5`. Tokens are in `frontend/tailwind.config.js`. Final branding is TBD. |
| Typography | Provisional: system font stack, with Noto Sans Gujarati/Devanagari fallbacks |
| Tone of voice | TBD |
| Design files (Figma or other) | TBD |

### Design v3.1 tokens (FEAT-013)

The web app uses the M1.1 v3.1 design tokens: teal brand `#0F766E` (deep `#0B4F4A`), amber accent `#F59E0B`, warm page `#FAF8F5`, ink `#16233A`, with a matching dark theme (system setting). Fonts: Figtree and Noto Sans Gujarati (bundled, SIL OFL). Tokens are CSS variables in `frontend/src/index.css`, mapped to Tailwind names in `tailwind.config.js` (`bg-brand`, `text-ink-muted`, `bg-card`, …). `ink` is dark in light mode and light in dark mode: pair `bg-ink` with `text-page` (never `text-white`); dimming behind sheets and over photos uses `bg-scrim`, which stays dark in both themes. Sample photos from the design preview are **not** used (rights not cleared); pets show their own photo or an initial.

## 4. Interfaces

| Interface | Users | Technology | Status |
|---|---|---|---|
| Admin / back-office | TBD | Frappe Desk (proposed) | Not started |
| Customer-facing web | Pet Parents, Providers | React in Frappe (D-022) | Login, signup and profile built (FEAT-001) |
| Mobile | TBD | TBD | Not started |

## 5. Baseline UX Principles (proposed)

- Mobile-first for customer-facing screens.
- Accessibility target: WCAG 2.1 AA (proposed).
- Clear empty, loading, and error states on every view.
- Use Frappe standard Desk components for back-office screens. Avoid heavy client-script customisation.
- Localisation-ready strings (`__("...")` in Frappe).

## 6. Pending Decisions

- Branding (reuse from the existing app, or a new design)
- Frontend technology for customer-facing UI
- Supported languages

## 7. Related Documents

[Product Vision](01_PRODUCT_VISION.md) · [Requirements](03_REQUIREMENTS.md) · [System Architecture](04_SYSTEM_ARCHITECTURE.md)
