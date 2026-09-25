# System Architecture & Technical Design

## 1. System Overview

The **Norway Company Revenue Leaderboard** is engineered as a high-performance, decoupled three-tier architecture:

```
┌─────────────────────────────────────────────────────────┐
│              Brønnøysundregistrene APIs                 │
│         (Enhetsregisteret & Regnskapsregisteret)        │
└────────────────────────────┬────────────────────────────┘
                             │ HTTPS / REST (JSON)
                             ▼
┌─────────────────────────────────────────────────────────┐
│             Python Ingestion & Validation               │
│               (data_pipeline/*.py)                      │
└────────────────────────────┬────────────────────────────┘
                             │ WAL Mode / SQLite (or Postgres)
                             ▼
┌─────────────────────────────────────────────────────────┐
│             Database Layer (SQLite / FTS5)              │
│       companies | financial_records | pipeline_runs     │
└────────────────────────────┬────────────────────────────┘
                             │ Connection Pool / Raw SQL
                             ▼
┌─────────────────────────────────────────────────────────┐
│                FastAPI Backend (Python)                 │
│         /api/leaderboard | /api/companies | /api/search  │
└────────────────────────────┬────────────────────────────┘
                             │ JSON / REST
                             ▼
┌─────────────────────────────────────────────────────────┐
│               React + Vite Frontend (SPA)               │
│          Dynamic Leaderboard, Drawer, Methodology       │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Database Design & Schema

### `companies`
- `org_number` (TEXT PRIMARY KEY): 9-digit unique Norwegian legal identifier.
- `name` (TEXT NOT NULL): Legal registered name.
- `name_normalized` (TEXT NOT NULL): Lowercase whitespace-trimmed string for fast fuzzy search.
- `org_form_code`, `org_form_name`: Legal organizational form (AS, ASA, etc.).
- `nace_code`, `nace_description`: Primary NACE Rev. 2 industry classification.
- `category_id`, `category_name`: Mapped business category.
- `address`, `postal_code`, `city`, `municipality`, `county`: Location metadata.
- `employee_count`, `registered_in_mva`: Operational statistics.
- `updated_at`: Last sync timestamp.

### `financial_records`
- `id` (INTEGER PRIMARY KEY AUTOINCREMENT).
- `org_number` (TEXT NOT NULL, FK to `companies`).
- `financial_year` (INTEGER NOT NULL): Fiscal reporting year.
- `period_start`, `period_end` (TEXT): Dates in ISO `YYYY-MM-DD`.
- `account_type` (TEXT): `SELSKAP` (solo) or `KONSERN` (group).
- `revenue` (REAL): Operating revenue in native currency.
- `operating_profit` (REAL): Operating profit (EBIT).
- `ordinary_result_before_tax` (REAL).
- `annual_result` (REAL): Net profit after tax.
- `currency` (TEXT): Default `NOK` (or `USD`, `EUR`).
- `revenue_field_used` (TEXT): `sumDriftsinntekter` or `salgsinntekter`.
- `extraction_status` (TEXT): `valid`, `uncertain`, `missing`, `error`.
- `uncertainty_reason` (TEXT).
- `source_reference_id` (TEXT): Upstream filing ID in Regnskapsregisteret.
- `retrieved_at` (TEXT).

### Performance Optimizations
- **WAL Mode (Write-Ahead Logging)**: Enables concurrent readers alongside active pipeline writers.
- **Indexes**: Composite indexes on `(org_number, financial_year)`, `(category_id, revenue)`, `(municipality)`.
- **FTS5 Virtual Table**: Provides instant Norwegian full-text search across names, municipalities, and NACE descriptions with automatic sync triggers.

---

## 3. Backend Architecture (FastAPI)

- **Routing Layer**:
  - `routers/leaderboard.py`: Dynamic rankings using SQLite window functions (`DENSE_RANK() OVER (ORDER BY revenue DESC)`).
  - `routers/companies.py`: Comprehensive profile and full historical financial statement series.
  - `routers/categories.py`: Aggregated category statistics and top corporate champions.
  - `routers/search.py`: Fast full-text and numeric prefix search.
  - `routers/stats.py`: Platform-wide counters and pipeline logs.
- **Validation**: Pydantic schemas enforce type safety and documentation generation (`/docs`).

---

## 4. Frontend Architecture (React + Vite)

- **State Management**: Lightweight React hooks (`useState`, `useEffect`) with debounced search queries.
- **Visual Design**: Custom design system in `index.css` featuring dark slate tones, glassmorphism, glowing status badges, and Scandinavian typography.
- **Responsive Layout**: Adapts from mobile screens up to 4K monitors.
