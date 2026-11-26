/**
 * Advertisements & Payments API client module.
 * Strictly communicates with backend /api/advertisements and /api/payments.
 */
import { request } from "@/core/http";

export async function fetchAdPackages() {
  return request("/advertisements/packages");
}

export async function fetchActiveAds(placement = "all") {
  const query = placement && placement !== "all" ? `?placement=${placement}` : "";
  return request(`/advertisements/active${query}`);
}

export async function screenAdvertisement(adData) {
  return request("/advertisements/screen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(adData),
  });
}

export async function createAdvertisement(adData) {
  return request("/advertisements", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(adData),
  });
}

export async function fetchAllAdsAdmin() {
  return request("/advertisements/admin/all");
}

export async function fetchAdById(adId) {
  return request(`/advertisements/${adId}`);
}

export async function updateAdStatus(adId, status, notes = "") {
  return request(`/advertisements/${adId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, notes }),
  });
}

export async function recordAdImpression(adId) {
  return request(`/advertisements/${adId}/impression`, {
    method: "POST",
  }).catch(() => {});
}

export async function recordAdClick(adId) {
  return request(`/advertisements/${adId}/click`, {
    method: "POST",
  }).catch(() => {});
}

export async function fetchAdAnalytics(adId) {
  return request(`/advertisements/${adId}/analytics`);
}

// ── Payment Endpoints ──────────────────────────────────────────────────────────

export async function createPaymentIntent({ advertisementId, packageId, durationDays, currency = "NOK" }) {
  return request("/payments/intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      advertisement_id: advertisementId,
      package_id: packageId,
      duration_days: durationDays,
      currency,
    }),
  });
}

export async function verifyPayment({ paymentId, transactionReference, simulateFailure = false }) {
  return request("/payments/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      payment_id: paymentId,
      transaction_reference: transactionReference,
      simulate_failure: simulateFailure,
    }),
  });
}

export async function fetchPaymentRecord(paymentId) {
  return request(`/payments/${paymentId}`);
}
