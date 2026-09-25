"""Company entity, search, profiles, performance series, and growth analytics domain."""
from backend.domains.companies.router import router as companies_router
from backend.domains.companies.search_router import router as search_router
from backend.domains.companies.performance_router import router as performance_router
from backend.domains.companies.service import fetch_company_profile, search_companies_service

__all__ = [
    "companies_router",
    "search_router",
    "performance_router",
    "fetch_company_profile",
    "search_companies_service"
]
