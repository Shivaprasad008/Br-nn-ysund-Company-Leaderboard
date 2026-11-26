/**
 * Imports & Document Storage Domain API — Domain-Aware
 */
import { request, API_BASE, getAuthHeaders } from "@/core/http";

export async function fetchUploadDomains() {
  return request("/imports/domains");
}

export async function uploadDataset(file, domain = "financial_data") {
  const form = new FormData();
  form.append("file", file);
  form.append("domain", domain);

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

export async function screenImport(importId) {
  return request(`/imports/${importId}/screen`, { method: "POST" });
}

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

/**
 * Runs the full AI agent pipeline via Server-Sent Events (SSE).
 * The agent uploads → screens → maps fields → validates → confirms automatically.
 *
 * @param {number} importId - The import ID to process
 * @param {function} onEvent - Callback called for each stage event: (event: {stage, status, message, data}) => void
 * @param {function} onComplete - Called when the stream ends
 * @param {function} onError - Called on network/stream error
 * @returns {function} abort - Call to cancel the stream
 */
export function runAgentPipeline(importId, onEvent, onComplete, onError) {
  const authHeaders = getAuthHeaders();
  let aborted = false;

  // Use fetch + ReadableStream for SSE with auth headers
  const controller = new AbortController();

  (async () => {
    try {
      const res = await fetch(`${API_BASE}/imports/${importId}/agent/run`, {
        method: "POST",
        headers: { ...authHeaders },
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await res.text();
        let detail = `Agent pipeline failed (${res.status})`;
        try { detail = JSON.parse(body).detail || detail; } catch { /* ignore */ }
        if (onError) onError(new Error(detail));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done || aborted) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? ""; // Keep incomplete line in buffer

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const event = JSON.parse(jsonStr);
            if (onEvent) onEvent(event);
            if (event.stage === "done") {
              if (onComplete) onComplete();
              return;
            }
          } catch {
            // skip malformed SSE line
          }
        }
      }

      if (!aborted && onComplete) onComplete();
    } catch (err) {
      if (!aborted && onError) onError(err);
    }
  })();

  return () => {
    aborted = true;
    controller.abort();
  };
}
