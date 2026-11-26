/**
 * Company Domain API
 */
import { request } from "@/core/http";

export async function fetchCompanyDetail(orgNumber) {
  return request(`/companies/${orgNumber}`);
}

export async function fetchCompanyAuditTrail(orgNumber) {
  return request(`/companies/${orgNumber}/audit`);
}

export async function fetchCompanyGrowth(orgNumber) {
  return request(`/companies/${orgNumber}/growth`);
}

export async function fetchRankingHistory(orgNumber) {
  return request(`/companies/${orgNumber}/ranking-history`);
}

export async function fetchCompanyEvents(orgNumber) {
  return request(`/companies/${orgNumber}/events`);
}

export async function fetchCompanySources(orgNumber) {
  return request(`/companies/${orgNumber}/sources`);
}

export async function fetchPerformanceSeries(orgNumber) {
  return request(`/companies/${orgNumber}/performance-series`);
}

export async function fetchFinancialHistory(orgNumber, { metric = "revenue", range = "MAX", currency = null } = {}) {
  const params = new URLSearchParams();
  if (metric) params.set("metric", metric);
  if (range) params.set("range", range);
  if (currency) params.set("currency", currency);
  return request(`/companies/${orgNumber}/financial-history?${params.toString()}`);
}

export async function searchCompanies(query, limit = 15) {
  if (!query || !query.trim()) return [];
  const params = new URLSearchParams({
    q: query.trim(),
    limit: String(limit),
  });
  return request(`/search?${params.toString()}`);
}

export async function askCompanyAI(orgNumber, question, compareOrgNumber = null) {
  return request("/ai/company", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      org_number: orgNumber,
      question,
      compare_org_number: compareOrgNumber,
    }),
  });
}
