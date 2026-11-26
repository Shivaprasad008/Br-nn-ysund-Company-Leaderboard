"""
Pydantic Schemas for API responses and request validation.
"""
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

# Supported ranking views
RankingView = Literal["latest_available", "common_year"]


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
    rank_overall: Optional[int] = None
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
    revenue_nok: Optional[float] = None
    exchange_rate_to_nok: Optional[float] = None
    exchange_rate_source: Optional[str] = None
    exchange_rate_method: Optional[str] = "income_statement_period_average"
    operating_profit: Optional[float] = None
    operating_margin_pct: Optional[float] = None
    annual_result: Optional[float] = None
    growth_pct: Optional[float] = None
    currency: str = "NOK"
    revenue_field_used: Optional[str] = None
    extraction_status: str
    validation_status: Optional[str] = "verified"
    source_reference_id: Optional[str] = None
    ranking_view: str = "latest_available"


class LeaderboardResponse(BaseModel):
    total_count: int
    page: int
    page_size: int
    total_pages: int
    category_id: Optional[str] = None
    year: Optional[int] = None
    ranking_view: str = "latest_available"
    account_scope: str = "entity"  # 'entity' or 'group'
    methodology_version: str = "1.1"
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
    total_companies: int = 0
    total_financial_records: int = 0
    valid_records_count: int = 0
    uncertain_records_count: int = 0
    missing_records_count: int = 0
    total_runs: int = 0
    recent_runs: List[Dict[str, Any]] = []


class StatsResponse(BaseModel):
    total_companies: int
    total_financial_records: int = 0
    total_records: int = 0
    total_revenue_nok: float
    categories_count: int
    latest_reporting_year: Optional[int] = None
    top_company: Optional[Dict[str, Any]] = None


class RecentFilingItem(BaseModel):
    org_number: str
    name: str
    category_id: str
    category_name: str
    municipality: Optional[str] = None
    financial_year: int
    account_type: str
    revenue: Optional[float] = None
    revenue_nok: Optional[float] = None
    currency: str = "NOK"
    extraction_status: str
    source_reference_id: Optional[str] = None
    retrieved_at: Optional[str] = None
    rank_overall: Optional[int] = None


class DataQualityReport(BaseModel):
    companies_inspected: int
    verified_records: int
    excluded_records: int
    currency_issues: List[Dict[str, Any]] = []
    missing_years: List[Dict[str, Any]] = []
    duplicate_records: List[Dict[str, Any]] = []
    metric_mapping_issues: List[Dict[str, Any]] = []
    suspicious_growth: List[Dict[str, Any]] = []
    incorrect_ranks: List[Dict[str, Any]] = []
    superseded_records: List[Dict[str, Any]] = []
    remaining_manual_review: List[Dict[str, Any]] = []
