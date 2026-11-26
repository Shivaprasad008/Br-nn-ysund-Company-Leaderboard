<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/784166c9-1502-4270-8b1a-8d2f0a61544e" />


# 🇳🇴 Brønnøysund Company Leaderboard

### Norway Company Revenue Leaderboard & Financial Intelligence

![Norway Company Leaderboard](assets/leaderboard_preview.png)

**A platform to discover, compare, and understand Norwegian companies using official company records and statutory financial accounts.**

Search for companies, explore revenue rankings, view annual financial reports, compare business performance, and analyze historical financial information through interactive charts.

## 📸 Platform Preview

![Company Leaderboard](assets/leaderboard_preview.png)

**Platform demonstration:** [Watch the demo video](assets/demo_clip.mp4)

---

## 1. What is this project?

Brønnøysund Company Leaderboard is a web application that collects Norwegian company information and financial records from official public data sources.

It organizes the information into an easy-to-use dashboard.

Users can:

- Search for a Norwegian company.
- Find a company using its organization number.
- View registered company information.
- Explore companies by industry.
- Compare annual revenue and profit.
- View national company rankings.
- Inspect annual financial accounts.
- Explore historical financial performance.
- View company locations.
- Ask questions using the AI assistant.

The main purpose is to make Norwegian company information easier to find, understand, and compare.

---

## 2. Main Features

| Feature | What it does |
|---|---|
| Company Search | Finds companies by name or organization number. |
| Revenue Leaderboard | Ranks eligible companies by comparable reported revenue. |
| Recently Filed Accounts | Shows recently retrieved or filed annual accounts. |
| Company Profiles | Displays company identity and financial information. |
| Financial Charts | Visualizes available historical financial observations. |
| Sector Explorer | Groups companies by industry classification. |
| Company Map | Displays companies with verified geographic locations. |
| AI Assistant | Answers questions using available company records. |
| Data Upload | Imports and validates supported datasets. |
| Audit Trail | Shows data sources, extraction details, and validation status. |
| Advertisements | Supports separate sponsored placements. |

---

## 3. Where Does the Data Come From?

The platform uses official Norwegian public data sources.

### A. Enhetsregisteret — Company Information

Official source:

https://data.brreg.no/enhetsregisteret/api/dokumentasjon/en/index.html

This source provides available company registration information.

| Information displayed | Data collected |
|---|---|
| Company Name | Registered company name |
| Organization Number | Unique nine-digit organization number |
| Legal Form | Company legal organization type |
| Registration Status | Registered or other reported status |
| Registered Address | Official registered address |
| Municipality | Registered municipality |
| Industry | Available NACE industry classification |
| Registration Information | Available registration and update details |

### B. Regnskapsregisteret — Financial Accounts

Official source:

https://data.brreg.no/regnskapsregisteret/regnskap/swagger-ui/swagger-ui/index.html?urls.primaryName=aarsregnskap

This source provides available statutory annual-account information.

| Financial information | What it means |
|---|---|
| Operating Revenue | Income from operating activities, using a defined accounting field |
| Sales Revenue | Revenue from sales where available |
| Operating Profit | Result from operating activities |
| Profit or Loss | Reported financial result |
| Total Assets | Reported company assets |
| Financial Year | Period covered by the annual account |
| Filing Information | Available filing or publication details |
| Account Document | Original statutory financial statement |

The platform must preserve the original accounting field and its meaning. Different financial metrics must not be treated as interchangeable.

### C. Norges Bank — Currency Conversion

Official source:

https://www.norges-bank.no/en/topics/Statistics/exchange_rates/

Used to support documented conversion of foreign-currency financial values into NOK where applicable.

The platform should retain:

- Original currency.
- Original reported amount.
- Exchange-rate value.
- Exchange-rate date or period.
- Exchange-rate source.
- Converted NOK amount.

A foreign-currency amount must never be compared directly with NOK amounts without appropriate normalization.

---

## 4. How Is the Data Collected?

The application follows this general process:

<escape>
Official Data Sources
       |
       v
Company Information Retrieval
       |
       v
Annual Account Retrieval
       |
       v
Financial Data Extraction
       |
       v
Validation and Normalization
       |
       v
Database Storage
       |
       v
Revenue Ranking Calculation
       |
       v
FastAPI Backend
       |
       v
React Frontend
       |
       v
Company Dashboard and Financial Charts
</escape>

### Step 1 — Retrieve Company Information

The backend requests company information using the official Enhetsregisteret API.

It identifies companies using their organization numbers.

### Step 2 — Retrieve Annual Accounts

The ingestion pipeline retrieves available annual-account records from Regnskapsregisteret.

### Step 3 — Extract Financial Values

The financial extraction service reads supported accounting fields and identifies the relevant financial period, currency, and account scope.

### Step 4 — Validate the Data

The validation process checks:

- Missing financial values.
- Invalid company identifiers.
- Duplicate records.
- Incorrect units.
- Currency differences.
- Financial-year differences.
- Incompatible financial metrics.
- Individual versus consolidated accounts.

### Step 5 — Store the Records

Validated records are saved through the backend database layer.

Original source information and extraction details should be retained for traceability.

### Step 6 — Calculate Company Rankings

The ranking service compares eligible, normalized financial observations.

The frontend receives calculated rankings from the backend.

### Step 7 — Display the Information

React requests the processed information through the FastAPI APIs and displays it in the company dashboard.

---

## 5. How Does the Revenue Ranking Work?

The leaderboard is designed to compare companies using comparable statutory financial information.

The ranking process is:

1. Identify the company.
2. Retrieve its available annual account.
3. Select the supported revenue metric.
4. Validate the reporting period and account scope.
5. Normalize currency and units where necessary.
6. Compare eligible normalized NOK values.
7. Sort from highest to lowest revenue.
8. Assign deterministic ranks.

### Available ranking views

**Latest Available**

Displays each eligible company's latest valid annual account. Different reporting years may appear, and each year must be visible.

**Common Financial Year**

Compares eligible companies using the same selected financial year.

### Important ranking rules

- Missing revenue must not become zero.
- Incomparable financial records must not be silently ranked.
- Consolidated and individual accounts must be distinguished.
- Profit must not be substituted for revenue.
- Advertisements must not influence rankings.
- Financial values must retain their original source references.

---

## 6. Financial Charts

The company profile includes financial visualization.

### Green Line Chart

Displays historical annual financial observations such as revenue and operating profit.

Features:

- Interactive tooltips.
- Historical values.
- Financial-year labels.
- Metric selection.
- Supported time ranges.
- Responsive chart display.

### Candlestick Chart

Supports genuine Open, High, Low, and Close observations when a suitable OHLC data source is integrated.

Annual statutory accounts do not provide OHLC market prices. Therefore, the platform must not generate artificial candlesticks from annual revenue or profit.

![Financial Line Chart](assets/line-chart-reference.png)

![Financial Candlestick Chart](assets/candlestick-chart-reference.png)

---

## 7. Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 19 | User interface |
| Build Tool | Vite | Development server and production build |
| Styling | CSS / Tailwind where configured | Visual design |
| Backend | Python and FastAPI | APIs and application logic |
| Database | PostgreSQL where configured | Company and financial records |
| Data Integration | Official BRREG APIs | Company and annual-account retrieval |
| Charts | Existing configured chart library | Financial visualization |
| Testing | Pytest | Backend tests |

---

## 8. Project Folder Structure

```text
Brønnøysund-Company-Leaderboard/
│
├── backend/
│   ├── core/
│   │   ├── database
│   │   ├── config
│   │   └── logging
│   │
│   ├── domains/
│   │   ├── auth/
│   │   ├── companies/
│   │   ├── leaderboard/
│   │   ├── imports/
│   │   ├── analytics/
│   │   └── pipeline/
│   │
│   └── main.py
│
├── frontend/
│   ├── src/
│   │   ├── core/
│   │   ├── domains/
│   │   │   ├── leaderboard/
│   │   │   ├── companies/
│   │   │   ├── imports/
│   │   │   ├── analytics/
│   │   │   ├── auth/
│   │   │   └── layout/
│   │   ├── api.js
│   │   ├── App.jsx
│   │   └── index.css
│   │
│   └── vite.config.js
│
├── upload/
│   ├── documents/
│   ├── samples/
│   └── README.md
│
├── config/
├── data_pipeline/
├── docs/
├── tests/
├── assets/
└── README.md
```

---

## 9. How to Run the Project

### Requirements

- Python 3.13, or a compatible version supported by the dependencies.
- Node.js 18 or later.
- npm.
- PostgreSQL if enabled by the project configuration.

### Step 1 — Open the project

```powershell
cd "C:\Workspace\Brønnøysund Company Leaderboard"
```

### Step 2 — Create the Python environment

```powershell
python -m venv .venv
```

Activate it:

```powershell
.\.venv\Scripts\Activate.ps1
```

### Step 3 — Install backend dependencies

```powershell
python -m pip install --upgrade pip
pip install -r backend/requirements.txt
```

### Step 4 — Configure the backend

Configure the required database connection, environment variables, official data-source settings, and optional AI credentials using the project's existing environment template.

Do not expose secrets in the frontend.

### Step 5 — Install frontend dependencies

```powershell
cd frontend
npm install
cd ..
```

### Step 6 — Run the backend

Open Terminal 1:

```powershell
.\.venv\Scripts\Activate.ps1

python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

Backend URL:

http://127.0.0.1:8000

API documentation:

http://127.0.0.1:8000/docs

### Step 7 — Run the frontend

Open Terminal 2:

```powershell
cd frontend
npm run dev
```

Frontend URL:

http://localhost:5173

### Step 8 — Run the data ingestion pipeline

From the project root, with the backend environment active:

```powershell
python data_pipeline/pipeline.py --mode standard
```

Check the pipeline's configuration and database connection before running it.

### Quick start

If the root project has a working combined development script:

```powershell
npm run dev
```

This should start both services only if the root script is configured to do so.

---

## 10. How to Test the Project

### Backend tests

From the project root:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pytest tests/ -v
```

### Frontend production build

```powershell
cd frontend
npm run build
```

### What should be tested?

- Company information retrieval.
- Financial extraction.
- Currency normalization.
- Industry classification.
- Revenue ranking.
- Data validation.
- API endpoints.
- Company search.
- Financial charts.
- Upload processing.
- Frontend production build.

Publish the actual test results after running the suite.

---

## 11. Documentation

Additional technical information is available in the `docs/` folder:

- `data-research.md` — Official API research.
- `pipeline.md` — Data collection and processing.
- `financial-extraction.md` — Financial field extraction.
- `category-methodology.md` — Industry classification.
- `data-quality.md` — Validation and data quality.
- `architecture.md` — System design.
- `final-assessment-report.md` — Project assessment.

---

## 12. Data Quality and Transparency

This project distinguishes between official source records, extracted values, normalized financial values, and calculated rankings.

Every financial observation should retain its original reporting period, source, currency, unit, account scope, and validation status.

The platform is an independent project using public data. It is not presented as an official BRREG service or as formally certified or endorsed by the Norwegian government.

---

## ⚖️ License and Attribution

This project demonstrates the use of public Norwegian company information.

Consult the applicable terms of the official data sources and the Norwegian Licence for Open Government Data (NLOD), where applicable.

---

**Making Norwegian company financial information easier to discover, compare, and understand.** 🇳🇴
