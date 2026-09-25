"""
FastAPI Main Application for Norway Company Revenue Leaderboard.
"""
from dotenv import load_dotenv
load_dotenv()  # Load .env before anything else so OPENAI_API_KEY is available

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from backend.routers import leaderboard, companies, categories, search, stats, imports, analytics, auth
from data_pipeline.database import init_db, get_connection

app = FastAPI(
    title="Norway Company Revenue Leaderboard API",
    description="Official Brønnøysundregistrene data-driven leaderboard and revenue ranking API.",
    version="1.0.0"
)

# Enable CORS for frontend development and production
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(leaderboard.router)
app.include_router(companies.router)
app.include_router(categories.router)
app.include_router(search.router)
app.include_router(stats.router)
app.include_router(imports.router)
app.include_router(analytics.router)


@app.on_event("startup")
def startup_event():
    """Ensure database schema is initialized on boot."""
    init_db()
    conn = get_connection()
    try:
        auth.init_auth_tables(conn)
    finally:
        conn.close()


@app.get("/api/health")
def health_check():
    """Service health and connectivity check."""
    return {
        "status": "healthy",
        "service": "norway-company-leaderboard",
        "database": "sqlite",
        "api_version": "1.0.0"
    }


@app.get("/api/methodology")
def get_methodology():
    """Returns official documentation on data sourcing, revenue definitions, and ranking rules."""
    return {
        "sources": {
            "enhetsregisteret": {
                "name": "Enhetsregisteret (The Central Coordinating Register for Legal Entities)",
                "url": "https://data.brreg.no/enhetsregisteret/api/enheter",
                "purpose": "Official legal metadata, organization forms, registration status, NACE industry classification codes, and office address."
            },
            "regnskapsregisteret": {
                "name": "Regnskapsregisteret (Register of Company Accounts)",
                "url": "https://data.brreg.no/regnskapsregisteret/regnskap",
                "purpose": "Annual financial accounting reports submitted pursuant to the Norwegian Accounting Act (Regnskapsloven)."
            }
        },
        "revenue_extraction_hierarchy": [
            {
                "priority": 1,
                "field": "resultatregnskapResultat.driftsresultat.driftsinntekter.sumDriftsinntekter",
                "description": "Total Operating Income (sum driftsinntekter) — represents the primary official revenue metric under Norwegian GAAP."
            },
            {
                "priority": 2,
                "field": "resultatregnskapResultat.driftsresultat.driftsinntekter.salgsinntekter",
                "description": "Sales Revenue (salgsinntekter) — used as fallback if sumDriftsinntekter is empty or null."
            }
        ],
        "ranking_rules": [
            "Companies are ranked primarily by latest reported annual operating revenue.",
            "Solo financial statements (SELSKAP) are prioritized over consolidated group statements (KONSERN) to prevent double counting across domestic parent and subsidiaries.",
            "All financial values are preserved in their native reported units and verified against the official Brønnøysund submission records."
        ],
        "quality_classifications": {
            "valid": "Complete company metadata, verified 12-month annual filing, positive revenue, verified against Regnskapsregisteret.",
            "uncertain": "Irregular fiscal period (<330 days or >380 days), foreign currency reporting (e.g. USD/EUR), or negative reported revenue.",
            "missing": "Registered legal entity in Enhetsregisteret that has not yet filed or submitted annual accounts to Regnskapsregisteret.",
            "error": "Temporary network timeout or malformed upstream payload from public registry."
        }
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)
