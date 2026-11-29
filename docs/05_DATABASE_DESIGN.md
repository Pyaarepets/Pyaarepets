# 05 — Database Design

| Field | Value |
|---|---|
| **Purpose** | Documents the data model, entity relationships, and any migration from the existing Supabase database |
| **Current status** | Draft. **No schema exists.** The Supabase schema has not been reviewed. |
| **Last updated** | 2026-11-29 |
| **Dependencies** | [Requirements](03_REQUIREMENTS.md), [System Architecture](04_SYSTEM_ARCHITECTURE.md), D-003, D-004 |
| **Owner** | Technical Architect (TBD) |

---

## 1. Purpose

This document gives the logical data model behind the [DocType Catalog](06_DOCTYPE_CATALOG.md). In Frappe, each DocType maps to a `tab<DocType>` table. The DocType Catalog holds field-level detail. This document covers entities, relationships, and data lifecycle.

## 2. Current Status

- No database, migrations, or DocType JSON exist in this repo [VERIFIED].
- The existing Supabase schema is **unknown to this documentation** [STATED that it exists].

## 3. Entity Overview

| Entity | Description | Maps to DocType | Status |
|---|---|---|---|
| TBD | TBD | TBD | Not designed |

## 4. Entity-Relationship Diagram

TBD. Add a Mermaid `erDiagram` once entities are approved.

## 5. Supabase → Frappe Mapping (only if D-004 requires migration)

| Supabase table | Frappe DocType | Transform notes | Status |
|---|---|---|---|
| TBD | TBD | TBD | Not started |

**Rules:**

- Supabase schema information must come from a sanitised export (schema only, no data, no credentials) that a human provides.
- Agents must never connect to the Supabase project directly.
- Migration scripts must run against **non-production copies** first.

## 6. Data Conventions (Frappe)

- Primary key: `name`. The naming rule per DocType is set in the DocType Catalog.
- Standard fields (`owner`, `creation`, `modified`, `modified_by`, `docstatus`) are managed by Frappe.
- Use Link fields for references and Child Tables for one-to-many owned rows.
- Schema changes are made through DocType JSON in git. Data fixes are made through patches.

## 7. Data Retention, Backup & Privacy

TBD. See [Security Guidelines](10_SECURITY_GUIDELINES.md).

## 8. Pending Decisions

- Entities and relationships (after Phase 1)
- Whether migration from Supabase is required (D-004)
- Database engine confirmation (MariaDB is the Frappe default; PostgreSQL support is TBD)

## 9. Related Documents

[DocType Catalog](06_DOCTYPE_CATALOG.md) · [System Architecture](04_SYSTEM_ARCHITECTURE.md) · [Security](10_SECURITY_GUIDELINES.md)
