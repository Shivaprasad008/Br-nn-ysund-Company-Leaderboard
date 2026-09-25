/**
 * Core HTTP client utility for Norway Financial Insights.
 * Handles API Base URL, auth headers, and response parsing.
 */

export const API_BASE = import.meta.env.VITE_API_URL || "/api";

export function getAuthHeaders() {
  const token = localStorage.getItem("auth_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function request(path, options = {}) {
  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const headers = {
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errorBody = await res.text();
    let detail = `HTTP error ${res.status}`;
    try {
      const parsed = JSON.parse(errorBody);
      detail = parsed.detail || parsed.message || detail;
    } catch {
      // ignore
    }
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/**
 * Universal Norwegian Krone / Multi-currency formatter.
 */
export function formatCurrency(amount, currency = "NOK") {
  if (amount === undefined || amount === null) return "N/A";
  const num = Number(amount);
  if (isNaN(num)) return "N/A";

  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";

  if (abs >= 1e9) {
    return `${sign}${(abs / 1e9).toFixed(2).replace(".", ",")} mrd ${currency}`;
  }
  if (abs >= 1e6) {
    return `${sign}${(abs / 1e6).toFixed(2).replace(".", ",")} mill ${currency}`;
  }
  return `${sign}${Math.round(abs).toLocaleString("nb-NO")} ${currency}`;
}
