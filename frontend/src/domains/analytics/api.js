/**
 * Analytics & AI Chat Domain API
 */
import { request } from "@/core/http";

export async function sendAIChat(message, context = null, sessionId = null) {
  return request("/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      context,
      session_id: sessionId,
    }),
  });
}

export async function fetchAIHealth() {
  return request("/ai/health");
}

export async function compareDatasets(leftImportId, rightImportId) {
  return request("/datasets/compare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      left_import_id: leftImportId,
      right_import_id: rightImportId,
    }),
  });
}

export async function analyzeCompanyAI(orgNumber) {
  return request("/ai/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ org_number: orgNumber }),
  });
}
