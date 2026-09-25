"""
Pydantic Schemas for API responses and request validation.
"""
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class CompanyBase(BaseModel):
    org_number: str
    name: str
    org_form_code: Optional[str] = None
    org_form_name: Optional[str] = None
    nace_code: Optional[str] = None
    nace_description: Optional[str] = None
    category_id: str
    category_name: str
    municipality: Optional[str] = None
    city: Optional[str] = None
    employee_count: int = 0


class FinancialRecordItem(BaseModel):
    id: Optional[int] = None
    org_number: str
    financial_year: int
    period_start: Optional[str] = None
    period_end: Optional[str] = None
    account_type: str = "SELSKAP"
    revenue: Optional[float] = None
    operating_profit: Optional[float] = None
    operating_margin_pct: Optional[float] = None
    ordinary_result_before_tax: Optional[float] = None
    annual_result: Optional[float] = None
    currency: str = "NOK"
    revenue_field_used: Optional[str] = None
    extraction_status: str
    uncertainty_reason: Optional[str] = None
    source_reference_id: Optional[str] = None
    retrieved_at: Optional[str] = None


class LeaderboardItem(BaseModel):
    rank: int
    org_number: str
    name: str
    org_form_code: Optional[str] = None
    category_id: str
    category_name: str
    municipality: Optional[str] = None
    city: Optional[str] = None
    nace_code: Optional[str] = None
    nace_description: Optional[str] = None
    employee_count: int = 0
    financial_year: int
    account_type: str
    revenue: Optional[float] = None
    operating_profit: Optional[float] = None
    operating_margin_pct: Optional[float] = None
    annual_result: Optional[float] = None
    currency: str = "NOK"
    revenue_field_used: Optional[str] = None
    extraction_status: str
    source_reference_id: Optional[str] = None


class LeaderboardResponse(BaseModel):
    total_count: int
    page: int
    page_size: int
    total_pages: int
    category_id: Optional[str] = None
    year: Optional[int] = None
    items: List[LeaderboardItem]


class CompanyDetailResponse(BaseModel):
    company: Dict[str, Any]
    latest_financial: Optional[Dict[str, Any]] = None
    historical_financials: List[Dict[str, Any]] = []
    rank_overall: Optional[int] = None
    rank_category: Optional[int] = None


class CategoryDetail(BaseModel):
    id: str
    name: str
    slug: str
    description: str
    icon: Optional[str] = None
    nace_prefixes: List[str] = []
    company_count: int = 0
    total_revenue: float = 0.0
    top_company_name: Optional[str] = None


class SearchResultItem(BaseModel):
    org_number: str
    name: str
    category_id: str
    category_name: str
    municipality: Optional[str] = None
    city: Optional[str] = None
    nace_code: Optional[str] = None
    latest_revenue: Optional[float] = None
    latest_year: Optional[int] = None
    currency: str = "NOK"


class PipelineStatusResponse(BaseModel):
    latest_run: Optional[Dict[str, Any]] = None
    total_companies: int
    total_financial_records: int
    valid_records_count: int
    uncertain_records_count: int
    missing_records_count: int


class StatsResponse(BaseModel):
    total_companies: int
    total_financial_records: int = 0
    total_records: int = 0
    total_revenue_nok: float
    categories_count: int
    latest_reporting_year: Optional[int] = None
    top_company: Optional[Dict[str, Any]] = None
