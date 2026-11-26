"""
FastAPI Main Application for Norway Company Revenue Leaderboard.
Domain-driven architecture with clean modular separation.
"""
from dotenv import load_dotenv
load_dotenv()  # Load .env before anything else so OPENAI_API_KEY is available

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from backend.core.config import CORS_ORIGINS
from backend.core.database import init_db, get_connection
from backend.domains.auth import router as auth_router, init_auth_tables
from backend.domains.leaderboard import (
    leaderboard_router, categories_router, stats_router
)
from backend.domains.companies import (
    companies_router, search_router, performance_router
)
from backend.domains.imports import router as imports_router
from backend.domains.imports.router import _ensure_domain_column
from backend.domains.analytics import router as analytics_router
from backend.domains.advertisements import advertisements_router, init_advertisement_tables
from backend.domains.payments import payments_router, init_payment_tables

@asynccontextmanager
async def lifespan(application: FastAPI):
    """Application lifespan handler — initialises DB schema on startup."""
    init_db()
    conn = get_connection()
    try:
        init_auth_tables(conn)
        init_advertisement_tables(conn)
        init_payment_tables(conn)
        _ensure_domain_column(conn)
        # Run NOK normalization migration (idempotent — safe to run on every startup)
        from data_pipeline.currency_normalization import migrate_add_nok_columns
        migrate_add_nok_columns(conn)
    finally:
        conn.close()
    yield  # Application runs here


app = FastAPI(
    title="Norway Company Revenue Leaderboard API",
    description="Official Brønnøysundregistrene data-driven leaderboard and revenue ranking API.",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend development and production
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Domain Routers
app.include_router(auth_router)
app.include_router(leaderboard_router)
app.include_router(categories_router)
app.include_router(companies_router)
app.include_router(performance_router)
app.include_router(search_router)
app.include_router(stats_router)
app.include_router(imports_router)
app.include_router(analytics_router)
app.include_router(advertisements_router)
app.include_router(payments_router)


# Startup logic has been moved to the lifespan context manager above
# to avoid the FastAPI @app.on_event deprecation warning.


@app.get("/health")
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
