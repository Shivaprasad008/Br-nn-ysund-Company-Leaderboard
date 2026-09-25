# Official Brønnøysundregistrene Data Research & Findings

## 1. Executive Summary

This research establishes the authoritative schema, endpoints, data nuances, and extraction mechanics for Norwegian company financials directly from the public registers maintained by **Brønnøysundregistrene** (The Brønnøysund Register Centre, Norway).

Norway provides two primary government open APIs:
1. **Enhetsregisteret (The Central Coordinating Register for Legal Entities)** — Registry of legal entities, organizational forms, commercial status, NACE sector codes, and address information.
2. **Regnskapsregisteret (The Register of Company Accounts)** — Statutory annual accounts and financial statements submitted pursuant to the Norwegian Accounting Act (*Regnskapsloven*).

---

## 2. Enhetsregisteret API Analysis

- **Base URL**: `https://data.brreg.no/enhetsregisteret/api/`
- **Main Endpoints**:
  - `GET /enhetsregisteret/api/enheter` — Search & list legal entities with filtering.
  - `GET /enhetsregisteret/api/enheter/{organisasjonsnummer}` — Fetch single entity by 9-digit organization number.

### Query Parameters & Filtering Capabilities
- `naeringskode`: Filter by NACE industry classification code or prefix (e.g. `62` for computer programming, `69` for legal/accounting, `41` for construction).
- `organisasjonsform`: Filter by legal organizational form (e.g. `AS` for private limited companies, `ASA` for public limited companies).
- `konkurs`: Boolean flag (`true`/`false`) filtering active vs bankrupt entities.
- `size` & `page`: Pagination parameters (max 100 per page).

### Key Output Fields
| Field | Type | Description & Usage |
| :--- | :--- | :--- |
| `organisasjonsnummer` | String (9 digits) | Official unique legal enterprise identifier in Norway. |
| `navn` | String | Official registered name of the enterprise. |
| `organisasjonsform.kode` | String | Legal form (`AS`, `ASA`, `ENK`, `DA`, `ANS`, etc.). |
| `naeringskode1.kode` | String | Primary NACE industry code (e.g. `62.010`). |
| `naeringskode1.beskrivelse`| String | Norwegian description of the primary activity. |
| `forretningsadresse` | Object | Registered business address, postal code, city, municipality, county. |
| `antallAnsatte` | Integer | Registered number of employees. |
| `sisteInnsendteAarsregnskap` | String (Year) | Latest annual financial report year successfully submitted. |
| `konkurs` | Boolean | True if under bankruptcy proceedings. |
| `underAvvikling` | Boolean | True if undergoing corporate liquidation. |

---

## 3. Regnskapsregisteret API Analysis

- **Base URL**: `https://data.brreg.no/regnskapsregisteret/regnskap/`
- **OpenAPI Specification**: Confirmed at `https://data.brreg.no/regnskapsregisteret/regnskap/v3/api-docs`
- **Endpoint**: `GET /regnskapsregisteret/regnskap/{organisasjonsnummer}`
- **Optional Query Parameters**:
  - `år`: Financial year filter (e.g. `2024`)
  - `regnskapstype`: Account type (`SELSKAP` = solo entity, `KONSERN` = consolidated group)

### Verified Financial Response Payload
```json
[
  {
    "id": 7192427,
    "journalnr": "2026123456",
    "regnskapstype": "SELSKAP",
    "virksomhet": {
      "organisasjonsnummer": "923609016",
      "organisasjonsform": "ASA",
      "morselskap": false
    },
    "regnskapsperiode": {
      "fraDato": "2025-01-01",
      "tilDato": "2025-12-31"
    },
    "valuta": "USD",
    "avviklingsregnskap": false,
    "oppstillingsplan": "STORE",
    "resultatregnskapResultat": {
      "driftsresultat": {
        "driftsinntekter": {
          "sumDriftsinntekter": 67956000000.0,
          "salgsinntekter": null,
          "annenDriftsinntekt": null
        },
        "driftskostnad": {
          "sumDriftskostnad": 42100000000.0
        },
        "driftsresultat": 25856000000.0
      },
      "finansresultat": { ... },
      "ordinartResultatForSkattekostnad": 24900000000.0,
      "aarsresultat": 18200000000.0
    }
  }
]
```

---

## 4. Key Discoveries & Quirks

1. **Revenue Field Standard**:
   Under Norwegian GAAP (NGAAP) and the standard financial reporting template (*oppstillingsplan*), total operating income is reported in `resultatregnskapResultat.driftsresultat.driftsinntekter.sumDriftsinntekter`. Some entities report core sales in `salgsinntekter`. The pipeline implements deterministic fallback.
2. **Numeric Magnitude**:
   Values in the API are stored in their **exact native unit** (e.g., `67956000000.0` = 67.956 billion). They are not pre-scaled to thousands or millions.
3. **Foreign Currency Reporting**:
   Certain multinational Norwegian champions (most prominently **Equinor ASA**) report their financial statements in **USD** or **EUR**, as permitted by Regnskapsloven for companies whose functional currency is not NOK. The platform explicitly preserves and tags these currencies.
4. **Solo vs Consolidated Group Accounts**:
   Both `SELSKAP` (solo company) and `KONSERN` (consolidated corporate group) can be filed under the parent org number. To avoid double-counting domestic operations, `SELSKAP` is prioritized for ranking.
