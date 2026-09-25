/**
 * Authentication Domain API
 */
import { request } from "@/core/http";

export async function loginUser(email, password) {
  const data = await request("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (data?.token) {
    localStorage.setItem("auth_token", data.token);
  }
  return data;
}

export async function registerUser({ fullName, email, password, company, role }) {
  const data = await request("/auth/register", {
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
  if (data?.token) {
    localStorage.setItem("auth_token", data.token);
  }
  return data;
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
