/**
 * Authentication Domain API
 * Handles registration, OTP verification, login, and session management.
 */
import { request } from "@/core/http";

export async function loginUser({ email, password }) {
  let data;
  try {
    data = await request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch (err) {
    // Check if the error indicates unverified email
    const detail = err?.message || "";
    if (detail.startsWith("EMAIL_NOT_VERIFIED:")) {
      const userId = detail.split(":")[1];
      const verifyErr = new Error("Email verification required.");
      verifyErr.code = "EMAIL_NOT_VERIFIED";
      verifyErr.userId = userId;
      throw verifyErr;
    }
    throw err;
  }
  if (data?.token) {
    localStorage.setItem("auth_token", data.token);
  }
  return data;
}

/**
 * Step 1: Register a new user (does NOT log in yet — OTP must be verified first).
 * Returns { user_id, email, email_masked, message }
 */
export async function registerUser({ fullName, email, password, company, role }) {
  return request("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
      company,
      role,
    }),
  });
}

/**
 * Step 2: Verify OTP sent to email after registration.
 * Returns { user_id, email, full_name, message } on success.
 */
export async function verifyEmailOTP(userId, otp) {
  return request("/auth/verify-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, otp }),
  });
}

/**
 * Resend OTP for a pending verification.
 * Rate-limited server-side.
 */
export async function resendOTP(userId) {
  return request("/auth/resend-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId }),
  });
}

export async function logoutUser() {
  try {
    await request("/auth/logout", { method: "POST" });
  } finally {
    localStorage.removeItem("auth_token");
  }
}

export async function fetchCurrentUser() {
  const token = localStorage.getItem("auth_token");
  if (!token) return null;
  try {
    return await request("/auth/me");
  } catch {
    localStorage.removeItem("auth_token");
    return null;
  }
}

export async function requestPasswordReset(email) {
  return request("/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}
