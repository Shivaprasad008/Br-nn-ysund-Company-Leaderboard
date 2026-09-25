/**
 * API client for Norway Company Revenue Leaderboard backend.
 * All endpoints resolve against the backend base URL.
 */

const API_BASE = import.meta.env.VITE_API_URL || "/api";

// ---------------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------------

export async function fetchLeaderboard({ categoryId, year, municipality, currency, page = 1, pageSize = 25 }) {
  const params = new URLSearchParams();
  if (categoryId && categoryId !== "all") params.append("category_id", categoryId);
  if (year) params.append("year", year);
  if (municipality && municipality !== "all") params.append("municipality", municipality);
  if (currency && currency !== "all") params.append("currency", currency);
  params.append("page", page);
  params.append("page_size", pageSize);

  const res = await fetch(`${API_BASE}/leaderboard?${params.toString()}`);
  if (!res.ok) throw new Error(`Leaderboard fetch error: ${res.statusText}`);
  return await res.json();
}

export async function fetchYears() {
  const res = await fetch(`${API_BASE}/leaderboard/years`);
  if (!res.ok) return [];
  return await res.json();
}

export async function fetchMunicipalities() {
  const res = await fetch(`${API_BASE}/leaderboard/municipalities`);
  if (!res.ok) return [];
  return await res.json();
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function fetchCategories() {
  const res = await fetch(`${API_BASE}/categories`);
  if (!res.ok) throw new Error(`Categories fetch error: ${res.statusText}`);
  return await res.json();
}

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

export async function fetchCompanyDetail(orgNumber) {
  const res = await fetch(`${API_BASE}/companies/${orgNumber}`);
  if (!res.ok) throw new Error(`Company detail error: ${res.statusText}`);
  return await res.json();
}

export async function fetchCompanyAudit(orgNumber) {
  const res = await fetch(`${API_BASE}/companies/${orgNumber}/audit`);
  if (!res.ok) throw new Error(`Audit error: ${res.statusText}`);
  return await res.json();
}

export async function fetchCompanyGrowth(orgNumber) {
  const res = await fetch(`${API_BASE}/companies/${orgNumber}/growth`);
  if (!res.ok) return null;
  return await res.json();
}

export async function fetchRankingHistory(orgNumber) {
  const res = await fetch(`${API_BASE}/companies/${orgNumber}/ranking-history`);
  if (!res.ok) return null;
  return await res.json();
}

export async function fetchCompanyEvents(orgNumber) {
  const res = await fetch(`${API_BASE}/companies/${orgNumber}/events`);
  if (!res.ok) return { items: [] };
  return await res.json();
}

export async function fetchCompanySources(orgNumber) {
  const res = await fetch(`${API_BASE}/companies/${orgNumber}/sources`);
  if (!res.ok) return { items: [] };
  return await res.json();
}

/** Performance series for stock-style graph (Section 87) */
export async function fetchPerformanceSeries(orgNumber) {
  const res = await fetch(`${API_BASE}/companies/${orgNumber}/performance-series`);
  if (!res.ok) throw new Error(`Performance series error: ${res.statusText}`);
  return await res.json();
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export async function searchCompanies(query) {
  if (!query || query.trim().length === 0) return [];
  const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}&limit=10`);
  if (!res.ok) return [];
  return await res.json();
}

// ---------------------------------------------------------------------------
// Stats / Platform
// ---------------------------------------------------------------------------

export async function fetchPlatformStats() {
  const res = await fetch(`${API_BASE}/stats/summary`);
  if (!res.ok) return null;
  return await res.json();
}

export async function fetchPipelineStatus() {
  const res = await fetch(`${API_BASE}/stats/pipeline`);
  if (!res.ok) return null;
  return await res.json();
}

/**
 * Fetch daily update analytics: rank changes, new records, data-quality flags today,
 * and an optional hourly event series.
 * Gracefully returns an empty structure if the endpoint doesn’t exist yet.
 */
export async function fetchDailyActivity() {
  try {
    const res = await fetch(`${API_BASE}/stats/daily-activity`);
    if (!res.ok) return { items: [], today_rank_changes: 0, today_new_records: 0, today_flags: 0, last_refresh: null };
    return await res.json();
  } catch {
    return { items: [], today_rank_changes: 0, today_new_records: 0, today_flags: 0, last_refresh: null };
  }
}

export async function fetchMethodology() {
  const res = await fetch(`${API_BASE}/methodology`);
  if (!res.ok) return null;
  return await res.json();
}

/** Biggest movers — top revenue gainers/losers */
export async function fetchBiggestMovers() {
  // Uses a leaderboard movers endpoint if available, otherwise falls back to AI chat
  const res = await fetch(`${API_BASE}/leaderboard/movers`).catch(() => null);
  if (res && res.ok) return await res.json();
  return null;
}

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------

export async function uploadCompanyData(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/imports/upload`, { method: "POST", body: form });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail || `Upload failed: ${res.statusText}`);
  return await res.json();
}

export async function fetchImportPreview(importId) {
  const res = await fetch(`${API_BASE}/imports/${importId}/preview`);
  if (!res.ok) throw new Error(`Preview fetch error: ${res.statusText}`);
  return await res.json();
}

export async function validateImport(importId) {
  const res = await fetch(`${API_BASE}/imports/${importId}/validate`, { method: "POST" });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail || `Validation failed: ${res.statusText}`);
  return await res.json();
}

export async function confirmImport(importId) {
  const res = await fetch(`${API_BASE}/imports/${importId}/confirm`, { method: "POST" });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail || `Import failed: ${res.statusText}`);
  return await res.json();
}

export async function fetchImportComparison(importId) {
  const res = await fetch(`${API_BASE}/imports/${importId}/comparison`);
  if (!res.ok) throw new Error(`Comparison fetch error: ${res.statusText}`);
  return await res.json();
}

export async function fetchImportHistory() {
  const res = await fetch(`${API_BASE}/imports`);
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : (data.items || []);
}

export async function fetchImportDetail(importId) {
  const res = await fetch(`${API_BASE}/imports/${importId}`);
  if (!res.ok) throw new Error(`Import detail error: ${res.statusText}`);
  return await res.json();
}

// ---------------------------------------------------------------------------
// AI
// ---------------------------------------------------------------------------

export async function askCompanyAI(orgNumber, question, compareOrgNumber = null) {
  const res = await fetch(`${API_BASE}/ai/company`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ org_number: orgNumber, question, compare_org_number: compareOrgNumber }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail || `AI request failed: ${res.statusText}`);
  return await res.json();
}

/**
 * Send a message to the global AI chat.
 * Supports AbortSignal for client-side timeout.
 */
export async function sendAIChat(message, context = {}, sessionId = null, signal = null) {
  const fetchOptions = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, context, session_id: sessionId }),
  };
  if (signal) fetchOptions.signal = signal;

  const res = await fetch(`${API_BASE}/ai/chat`, fetchOptions);
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail || "Norway Company AI is temporarily unavailable.");
  const data = await res.json();
  // Normalize: ensure "answer" field is present (backend contract)
  if (!data.answer && data.message) data.answer = data.message;
  return data;
}

/** AI health check */
export async function fetchAIHealth() {
  const res = await fetch(`${API_BASE}/ai/health`);
  if (!res.ok) return { ai_available: false, reason: "Health check failed." };
  return await res.json();
}

// ---------------------------------------------------------------------------
// Currency formatter
// ---------------------------------------------------------------------------

export function formatCurrency(amount, currency = "NOK") {
  if (amount === null || amount === undefined) return "Not Available";
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(2)}B ${currency}`;
  } else if (abs >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1)}M ${currency}`;
  } else if (abs >= 1_000) {
    return `${(amount / 1_000).toFixed(1)}K ${currency}`;
  } else {
    return `${Math.round(amount).toLocaleString("no-NO")} ${currency}`;
  }
}

// ---------------------------------------------------------------------------
// Authentication & User Session Management
// ---------------------------------------------------------------------------

const AUTH_TOKEN_KEY = "norway_intel_auth_token";

export function getStoredAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch (err) {
    console.error("Failed to persist auth token:", err);
  }
}

export function clearStoredAuthToken() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (err) {
    console.error("Failed to clear auth token:", err);
  }
}

export async function registerUser({ fullName, email, password, confirmPassword, company, role }) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
      confirm_password: confirmPassword,
      company: company || null,
      role: role || null,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Registration failed. Please check your information and try again.");
  }
  if (data.token) {
    setStoredAuthToken(data.token);
  }
  return data;
}

export async function loginUser({ email, password }) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Invalid email or password. Please verify your credentials.");
  }
  if (data.token) {
    setStoredAuthToken(data.token);
  }
  return data;
}

export async function fetchCurrentUser() {
  const token = getStoredAuthToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      clearStoredAuthToken();
      return null;
    }
    return await res.json();
  } catch {
    return null;
  }
}

export async function logoutUser() {
  const token = getStoredAuthToken();
  if (token) {
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Ignore network errors on logout
    }
  }
  clearStoredAuthToken();
}

export async function requestPasswordReset(email) {
  const res = await fetch(`${API_BASE}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || "Unable to send password reset request.");
  }
  return data;
}

