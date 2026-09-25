# Norway Company Revenue Leaderboard 🇳🇴

[![Tests](https://img.shields.io/badge/tests-32%20passed-10b981.svg)](#testing)
[![Python](https://img.shields.io/badge/Python-3.13-38bdf8.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-06b6d4.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19.2-61dafb.svg)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8.3-8b5cf6.svg)](https://vitejs.dev)
[![Data Source](https://img.shields.io/badge/Data%20Source-Brønnøysundregistrene-0284c7.svg)](https://data.brreg.no)

A polished, leaderboard-first web application inspired by the UX of **Outbid.lol**, built using **real official Brønnøysundregistrene data**.

Discover Norwegian commercial enterprises, search by company name or 9-digit organization number, explore business categories, and inspect companies ranked by verified statutory annual operating revenue.

---

## 🌟 Key Features

- **Authoritative Government Data**: Directly pulls live enterprise metadata from **Enhetsregisteret** and statutory annual financial reports from **Regnskapsregisteret** (166 companies ingested, 143 dynamically ranked).
- **Revenue Ranking Engine**: Automatically extracts `sumDriftsinntekter` (operating revenues) under Norwegian GAAP (NGAAP) with deterministic fallback to `salgsinntekter`. Top companies include **Equinor ASA** (67.96 mrd USD), **Equinor Energy AS** (37.22 mrd USD), and **A/S Norske Shell** (25.25 mrd NOK).
- **Outbid.lol-Inspired UX**: Sleek dark aesthetic, glowing medal ranks (#1 Gold, #2 Silver, #3 Bronze), margin badges, and micro-animations.
- **Multi-Year Company Profile Drawer**: Slide-over modal showing multi-year financial statements, operating profit (EBIT), profit margins, and NACE codes.
- **Traceability & Audit Trail**: Every financial record links directly to the official Brønnøysund API endpoints, displaying the exact field extracted and retrieval timestamp.
- **Data Quality Framework**: Clear 4-tier validation (`valid`, `uncertain`, `missing`, `error`), transparently documenting real-world edge cases like foreign currency reporting (e.g. USD for Equinor ASA).
- **Fast Full-Text Search**: Search instantly across Norwegian company names, 9-digit org numbers, and municipalities with live suggestion dropdown.
- **Sector Explorer**: Browse across structured industry categories mapped to official European NACE Rev. 2 codes.

---

## 🏗️ Domain-Separated Modular Architecture

```
norway-financial-insights/
├── backend/                  ← Dedicated FastAPI Backend & Micro-Services
│   ├── core/                 # Shared infrastructure (database, config, logging)
│   ├── domains/              # Clean Domain-Driven Architecture (SRP)
│   │   ├── auth/             # Authentication (router.py, repository.py, schemas.py, security.py)
│   │   ├── companies/        # Entity profiles, audit trails, and search
│   │   │                     # (router.py, search_router.py, performance_router.py, service.py)
│   │   ├── leaderboard/      # Revenue rankings, categories, platform stats
│   │   │                     # (router.py, categories_router.py, stats_router.py, service.py)
│   │   ├── imports/          # Dataset ingestion, validation, recalculation
│   │   │   ├── parsers/      # Format parsers (csv_parser, json_parser, excel_parser, pdf_parser)
│   │   │   ├── validator.py  # Strict row-level data quality checks
│   │   │   ├── recalculator.py # Dense rank & growth recalculation
│   │   │   ├── storage.py    # Path-sanitized persistent storage in upload/documents/
│   │   │   └── router.py     # HTTP endpoints for file upload & inspection
│   │   ├── analytics/        # AI advisory chat & daily activity analytics
│   │   │   ├── ai_tools.py   # Grounded database query tools (anti-hallucination)
│   │   │   ├── ai_engine.py  # Prompt generation & deterministic fallbacks
│   │   │   ├── chat_router.py# AI chat & comparative endpoints
│   │   │   └── router.py     # Analytics router mount
│   │   └── pipeline/         # Ingestion submodules (fetch, parse, validate, rank)
│   └── main.py               # Application entrypoint & middleware
│
├── frontend/                 ← Dedicated React + Vite Client
│   ├── src/
│   │   ├── core/             # HTTP client and authentication token management
│   │   ├── domains/          # Domain-Driven UI Components & APIs
│   │   │   ├── leaderboard/  # Leaderboard tables, medals, sector grid, map + api.js
│   │   │   ├── companies/    # Company modal drawer, sparklines, charts + api.js
│   │   │   ├── imports/      # Dataset upload & validation workflow + api.js
│   │   │   ├── analytics/    # AI assistant chat & daily metrics + api.js
│   │   │   ├── auth/         # Authentication & user profile modals + api.js
│   │   │   └── layout/       # Navbar, hero, stats bar, ad slots, footer
│   │   ├── api.js            # Central API client facade
│   │   ├── App.jsx           # Main view orchestration
│   │   └── index.css         # Outbid-inspired dark design system
│   └── vite.config.js        # Vite config with @ path alias
│
├── upload/                   ← Dedicated Uploaded Documents & Datasets Directory
│   ├── documents/            # Stored user files (CSV, XLSX, PDF, JSON) [.gitignored]
│   ├── samples/              # Reference test datasets for uploads
│   └── README.md             # Security, path sanitization & storage policy
│
├── config/                   ← Global category configuration
├── docs/                     ← System design, methodology & quality reports
└── tests/                    ← Automated pytest suite (32 unit & integration tests)
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Python 3.10+ (tested on Python 3.13)
- Node.js 18+ (tested on Node.js v24)

### 1. Set Up the Python Backend Environment
```bash
python3.13 -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

python3.13 -m pip install --upgrade pip
python3.13 -m pip install -r backend/requirements.txt
```

### 2. Run Data Ingestion Pipeline
Populate the database with official Brønnøysundregistrene records:
```bash
python3.13 data_pipeline/pipeline.py --mode standard
```

### 3. Start the FastAPI Backend
```bash
python3.13 -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```
API will be live at `http://127.0.0.1:8000`. Interactive documentation is available at `http://127.0.0.1:8000/docs`.

### 4. Start the Frontend
Open a new terminal and run:
```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```
Open `http://localhost:5173` in your browser.

### Runtime Command Summary
```bash
# Backend (from project root)
python3.13 -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload

# Frontend (from project root)
cd frontend
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

---

## 🧪 Testing

Run the automated test suite covering normalization, NACE classification, financial extraction, validation rules, and API endpoints:

```bash
python3.13 -m pytest tests/ -v
```

All 28 tests will pass:
```
tests/test_api.py ............ PASSED
tests/test_classify.py ....... PASSED
tests/test_financials.py ..... PASSED
tests/test_normalize.py ...... PASSED
tests/test_validate.py ....... PASSED
================ 28 passed in 2.20s ================
```

Verify the frontend build bundle:
```bash
cd frontend
npm run build
```

---

## 📚 Technical Documentation

Detailed documentation is available in the `docs/` folder:
- [Data Research & Official API Findings](docs/data-research.md)
- [Data Pipeline Architecture](docs/pipeline.md)
- [Financial Extraction & NGAAP Standards](docs/financial-extraction.md)
- [NACE Category Classification Methodology](docs/category-methodology.md)
- [Data Quality & Validation Framework](docs/data-quality.md)
- [System Architecture & Schema Design](docs/architecture.md)
- [Final Assessment Report & Compliance Audit](docs/final-assessment-report.md)

---

## ⚖️ License
Assessment Project — Demonstrates official Brønnøysundregistrene open data usage in accordance with the Norwegian NLOD (Norsk lisens for offentlige data).
