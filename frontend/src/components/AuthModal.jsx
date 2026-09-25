import React, { useState } from "react";
import { X, Lock, Mail, User, Building, Briefcase, CheckCircle, AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { loginUser, registerUser, requestPasswordReset } from "../api";

export default function AuthModal({ isOpen, initialMode = "login", onClose, onAuthSuccess }) {
  const [mode, setMode] = useState(initialMode); // "login" | "register" | "forgot"
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Form states
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");

  if (!isOpen) return null;

  const resetForm = () => {
    setErrorMessage("");
    setSuccessMessage("");
  };

  const switchMode = (newMode) => {
    resetForm();
    setMode(newMode);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    resetForm();

    if (!email.trim() || !password) {
      setErrorMessage("Please fill in both email and password.");
      return;
    }

    setLoading(true);
    try {
      const data = await loginUser({ email: email.trim(), password });
      setSuccessMessage("Signed in successfully!");
      setTimeout(() => {
        onAuthSuccess(data.user);
        onClose();
      }, 500);
    } catch (err) {
      setErrorMessage(err.message || "Failed to sign in. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    resetForm();

    if (!fullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please provide a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const data = await registerUser({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        company: company.trim() || undefined,
        role: role.trim() || undefined,
      });
      setSuccessMessage("Account created successfully!");
      setTimeout(() => {
        onAuthSuccess(data.user);
        onClose();
      }, 600);
    } catch (err) {
      setErrorMessage(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    resetForm();

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const data = await requestPasswordReset(email.trim());
      setSuccessMessage(data.message || "Instructions sent to your email.");
    } catch (err) {
      setErrorMessage(err.message || "Failed to process request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-modal-overlay" onClick={onClose}>
      <div
        className="auth-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="auth-modal-header">
          <div className="auth-brand-badge">
            <ShieldCheck size={16} className="text-accent-blue" />
            <span>Norway Intelligence ID</span>
          </div>
          <button
            className="auth-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Switcher (Login / Register) */}
        {mode !== "forgot" && (
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === "register" ? "active" : ""}`}
              onClick={() => switchMode("register")}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Status Alerts */}
        {errorMessage && (
          <div className="auth-alert error">
            <AlertCircle size={15} />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="auth-alert success">
            <CheckCircle size={15} />
            <span>{successMessage}</span>
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === "login" && (
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="auth-field">
              <label htmlFor="auth-login-email">Business Email</label>
              <div className="auth-input-wrapper">
                <Mail size={15} className="auth-field-icon" />
                <input
                  id="auth-login-email"
                  type="email"
                  placeholder="analyst@enterprise.no"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="auth-field">
              <div className="auth-label-row">
                <label htmlFor="auth-login-password">Password</label>
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => switchMode("forgot")}
                >
                  Forgot password?
                </button>
              </div>
              <div className="auth-input-wrapper">
                <Lock size={15} className="auth-field-icon" />
                <input
                  id="auth-login-password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={loading}
            >
              {loading ? "Signing in…" : "Sign In to Platform"}
              {!loading && <ArrowRight size={14} />}
            </button>

            <div className="auth-footer-text">
              Don't have an enterprise account?{" "}
              <button
                type="button"
                className="auth-link-inline"
                onClick={() => switchMode("register")}
              >
                Register now
              </button>
            </div>
          </form>
        )}

        {/* REGISTER FORM */}
        {mode === "register" && (
          <form className="auth-form" onSubmit={handleRegister}>
            <div className="auth-field">
              <label htmlFor="auth-reg-name">Full Name *</label>
              <div className="auth-input-wrapper">
                <User size={15} className="auth-field-icon" />
                <input
                  id="auth-reg-name"
                  type="text"
                  placeholder="Astrid Lind"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="auth-reg-email">Business Email *</label>
              <div className="auth-input-wrapper">
                <Mail size={15} className="auth-field-icon" />
                <input
                  id="auth-reg-email"
                  type="email"
                  placeholder="astrid@firm.no"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="auth-field">
                <label htmlFor="auth-reg-pwd">Password (8+ chars) *</label>
                <div className="auth-input-wrapper">
                  <Lock size={15} className="auth-field-icon" />
                  <input
                    id="auth-reg-pwd"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="auth-reg-conf">Confirm Password *</label>
                <div className="auth-input-wrapper">
                  <Lock size={15} className="auth-field-icon" />
                  <input
                    id="auth-reg-conf"
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="auth-grid-2">
              <div className="auth-field">
                <label htmlFor="auth-reg-company">Organization / Firm</label>
                <div className="auth-input-wrapper">
                  <Building size={15} className="auth-field-icon" />
                  <input
                    id="auth-reg-company"
                    type="text"
                    placeholder="e.g. DNB Markets"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                  />
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="auth-reg-role">Role</label>
                <div className="auth-input-wrapper">
                  <Briefcase size={15} className="auth-field-icon" />
                  <input
                    id="auth-reg-role"
                    type="text"
                    placeholder="e.g. Senior Analyst"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={loading}
            >
              {loading ? "Creating Account…" : "Create Account"}
              {!loading && <ArrowRight size={14} />}
            </button>

            <div className="auth-footer-text">
              Already have an account?{" "}
              <button
                type="button"
                className="auth-link-inline"
                onClick={() => switchMode("login")}
              >
                Sign in
              </button>
            </div>
          </form>
        )}

        {/* FORGOT PASSWORD FORM */}
        {mode === "forgot" && (
          <form className="auth-form" onSubmit={handleForgot}>
            <div style={{ marginBottom: "0.85rem", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
              Enter the business email associated with your account. We will send you instructions to safely recover your credentials.
            </div>

            <div className="auth-field">
              <label htmlFor="auth-forgot-email">Account Email</label>
              <div className="auth-input-wrapper">
                <Mail size={15} className="auth-field-icon" />
                <input
                  id="auth-forgot-email"
                  type="email"
                  placeholder="analyst@enterprise.no"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={loading}
            >
              {loading ? "Sending…" : "Send Reset Instructions"}
            </button>

            <div className="auth-footer-text">
              Remember your credentials?{" "}
              <button
                type="button"
                className="auth-link-inline"
                onClick={() => switchMode("login")}
              >
                Back to Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
