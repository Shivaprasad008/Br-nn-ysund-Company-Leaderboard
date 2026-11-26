/**
 * Leaderboard & Rankings Domain API
 * Supports ranking_view, account_scope, and recent-filings endpoint.
 */
import { request, API_BASE } from "@/core/http";

export async function fetchLeaderboard({
  page = 1,
  pageSize = 25,
  categoryId = null,
  year = null,
  municipality = null,
  currency = null,
  rankingView = "latest_available",
  accountScope = "entity",
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    ranking_view: rankingView,
    account_scope: accountScope,
  });
  // Treat sentinel "all" and empty string as no-filter
  if (categoryId && categoryId !== "all") params.append("category_id", categoryId);
  if (year) params.append("year", String(year));
  if (municipality && municipality !== "all") params.append("municipality", municipality);
  if (currency && currency !== "all") params.append("currency", currency);

  return request(`/leaderboard?${params.toString()}`);
}

export async function fetchRecentFilings({
  page = 1,
  pageSize = 20,
  categoryId = null,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (categoryId && categoryId !== "all") params.append("category_id", categoryId);
  return request(`/leaderboard/recent-filings?${params.toString()}`);
}

export async function fetchCategories() {
  return request("/categories");
}

export async function fetchCategoryDetail(categoryId) {
  return request(`/categories/${categoryId}`);
}

export async function fetchYears() {
  return request("/leaderboard/years");
}

export async function fetchMunicipalities() {
  return request("/leaderboard/municipalities");
}

export async function fetchPlatformStats() {
  return request("/stats/summary");
}

export async function fetchPipelineRuns() {
  return request("/stats/pipeline-runs");
}

export async function fetchQualityDistribution() {
  return request("/stats/quality-distribution");
}

export async function fetchDataQuality() {
  try {
    return await request("/leaderboard/data-quality");
  } catch {
    return null;
  }
}

export async function fetchDailyActivity() {
  try {
    return await request("/stats/daily-activity");
  } catch {
    return { items: [], today_rank_changes: 0, today_new_records: 0, today_flags: 0, last_refresh: null };
  }
}

export async function fetchPlatformAnalytics() {
  return request("/stats/analytics");
}

export async function fetchAuditReport() {
  return request("/leaderboard/audit-report");
}

export async function fetchWhyRank(orgNumber) {
  return request(`/leaderboard/why-rank/${orgNumber}`);
}
