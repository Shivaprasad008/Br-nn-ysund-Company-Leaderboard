# Data Pipeline Architecture & Ingestion Guide

## 1. Pipeline Overview

The data pipeline extracts, normalizes, validates, and persists real-time Norwegian corporate intelligence from **Enhetsregisteret** and **Regnskapsregisteret**.

```
┌─────────────────────────┐       ┌───────────────────────────┐
│  Enhetsregisteret API   │       │  Regnskapsregisteret API  │
│  (Metadata, NACE, Org)  │       │  (Annual Financials JSON) │
└───────────┬─────────────┘       └─────────────┬─────────────┘
            │                                   │
            ▼                                   ▼
┌─────────────────────────┐       ┌───────────────────────────┐
│   fetch_companies.py    │       │    fetch_financials.py    │
└───────────┬─────────────┘       └─────────────┬─────────────┘
            │                                   │
            ▼                                   ▼
┌─────────────────────────┐       ┌───────────────────────────┐
│      classify.py        │       │   parse_financials.py     │
│   (NACE → Categories)   │       │ (sumDriftsinntekter, NGAAP)│
└───────────┬─────────────┘       └─────────────┬─────────────┘
            │                                   │
            └───────────────┬───────────────────┘
                            ▼
              ┌───────────────────────────┐
              │       validate.py         │
              │(Valid/Uncertain/Missing)  │
              └─────────────┬─────────────┘
                            ▼
              ┌───────────────────────────┐
              │        database.py        │
              │   (SQLite WAL + FTS5)     │
              └─────────────┬─────────────┘
                            ▼
              ┌───────────────────────────┐
              │          rank.py          │
              │ (Overall / Category Ranks)│
              └───────────────────────────┘
```

---

## 2. Ingestion Modules

1. **`fetch_companies.py`**:
   - Paginates `GET /enhetsregisteret/api/enheter`.
   - Filters active commercial corporations (`organisasjonsform=AS`, `konkurs=false`).
   - Normalizes organization numbers, names, municipality, and contact data.
2. **`fetch_financials.py`**:
   - Queries `GET /regnskapsregisteret/regnskap/{orgNummer}`.
   - Handles network delays, HTTP 429 rate limits, and 5xx errors with exponential backoff retries.
   - Detects HTTP 404 cleanly as entities with no submitted financial reports.
3. **`parse_financials.py`**:
   - Extracts `sumDriftsinntekter` (operating income) and `salgsinntekter` (fallback).
   - Identifies accounting fiscal year from `regnskapsperiode.tilDato`.
   - Resolves multi-year submissions and extracts historical records.
4. **`classify.py`**:
   - Loads declarative rules from `config/category_config.json`.
   - Maps 5-digit NACE codes to 7 core business categories.
5. **`validate.py`**:
   - Classifies each record into `valid`, `uncertain`, `missing`, or `error`.
   - Tags specific audit flags (e.g. `FOREIGN_CURRENCY_USD`, `SHORT_ACCOUNTING_PERIOD`).
6. **`pipeline.py`**:
   - Master orchestrator.
   - Logs execution metrics in `pipeline_runs` table.

---

## 3. Rate Limits & Reliability

- **Polite Delay**: Configurable default delay (`0.15s`) between requests.
- **Custom User-Agent**: Identifies the client per Brønnøysund API best practices (`NorwayCompanyLeaderboard/1.0`).
- **Connection Reuse**: Uses standard persistent HTTP sessions with 25s timeout.
- **Idempotency**: All database inserts utilize `ON CONFLICT DO UPDATE` upsert semantics, enabling frequent safe pipeline runs.

---

## 4. Execution Commands

```bash
# Quick mode: marquee Norwegian corporate champions
python3.13 data_pipeline/pipeline.py --mode quick

# Standard mode: marquee champions + NACE sector seeds across all categories
python3.13 data_pipeline/pipeline.py --mode standard

# Full mode: deep sector crawl
python3.13 data_pipeline/pipeline.py --mode full

# Specific organization numbers
python3.13 data_pipeline/pipeline.py --orgs 923609016,989795848,984851006
```
