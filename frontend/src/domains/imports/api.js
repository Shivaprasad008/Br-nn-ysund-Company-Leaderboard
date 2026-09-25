/**
 * Imports & Document Storage Domain API
 */
import { request, API_BASE, getAuthHeaders } from "@/core/http";

export async function uploadDataset(file) {
  const form = new FormData();
  form.append("file", file);

  const res = await fetch(`${API_BASE}/imports/upload`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: form,
  });

  if (!res.ok) {
    const errorBody = await res.text();
    let detail = `Upload failed (${res.status})`;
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

// Alias for backwards compatibility
export const uploadCompanyData = uploadDataset;

export async function fetchImports() {
  return request("/imports");
}

export async function fetchImportPreview(importId) {
  return request(`/imports/${importId}/preview`);
}

export async function validateImport(importId) {
  return request(`/imports/${importId}/validate`, { method: "POST" });
}

export async function confirmImport(importId) {
  return request(`/imports/${importId}/confirm`, { method: "POST" });
}

export async function fetchComparison(importId) {
  return request(`/imports/${importId}/comparison`);
}

// Alias for backwards compatibility
export const fetchImportComparison = fetchComparison;

export async function fetchStoredDocuments() {
  return request("/imports/storage/files");
}

export function getImportFileUrl(importId) {
  return `${API_BASE}/imports/${importId}/file`;
}
