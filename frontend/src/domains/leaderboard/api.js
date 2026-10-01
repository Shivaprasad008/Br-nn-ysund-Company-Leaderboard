/**
 * Leaderboard & Rankings Domain API
 */
import { request, API_BASE } from "@/core/http";

export async function fetchLeaderboard({
  page = 1,
  pageSize = 25,
  categoryId = null,
  year = null,
  municipality = null,
  currency = null,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  // Treat sentinel value "all" (and empty string) as no-filter — never send to backend
  if (categoryId && categoryId !== "all") params.append("category_id", categoryId);
  if (year) params.append("year", String(year));
  if (municipality && municipality !== "all") params.append("municipality", municipality);
  if (currency && currency !== "all") params.append("currency", currency);

  return request(`/leaderboard?${params.toString()}`);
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

export async function fetchDailyActivity() {
  try {
    return await request("/stats/daily-activity");
  } catch {
    return { items: [], today_rank_changes: 0, today_new_records: 0, today_flags: 0, last_refresh: null };
  }
}

export async function fetchMethodology() {
  try {
    return await request("/methodology");
  } catch {
    return null;
  }
}
