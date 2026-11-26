import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  X, Lock, Mail, User, Building, Briefcase, CheckCircle, AlertCircle,
  ArrowRight, ShieldCheck, MailCheck, RefreshCw, KeyRound, UserCheck
} from "lucide-react";
import {
  loginUser, registerUser, verifyEmailOTP, resendOTP, requestPasswordReset
} from "@/api";
import "./AuthModal.css";

// ─────────────────────────────────────────────────────────────────────────────
// OTP Input: 6-digit box array
// ─────────────────────────────────────────────────────────────────────────────
function OTPInputBoxes({ value, onChange, disabled }) {
  const inputs = useRef([]);

  const handleKeyDown = (e, idx) => {
    if (e.key === "Backspace") {
      if (!value[idx] && idx > 0) {
        inputs.current[idx - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && idx > 0) {
      inputs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < 5) {
      inputs.current[idx + 1]?.focus();
    }
  };

  const handleChange = (e, idx) => {
    const char = e.target.value.replace(/\D/g, "").slice(-1);
    const next = value.split("");
    next[idx] = char;
    const joined = next.join("").slice(0, 6);
    onChange(joined.padEnd(6, ""));
    if (char && idx < 5) {
      inputs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const paste = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (paste.length === 6) {
      onChange(paste);
      inputs.current[5]?.focus();
    }
    e.preventDefault();
  };

  return (
    <div className="otp-boxes" onPaste={handlePaste}>
      {Array.from({ length: 6 }).map((_, idx) => (
        <input
          key={idx}
          ref={(el) => (inputs.current[idx] = el)}
          type="text"
          inputMode="numeric"
          maxLength={1}
          className="otp-box"
          value={value[idx] || ""}
          onChange={(e) => handleChange(e, idx)}
          onKeyDown={(e) => handleKeyDown(e, idx)}
          disabled={disabled}
          autoComplete="off"
          id={`otp-box-${idx}`}
        />
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Countdown timer display
// ─────────────────────────────────────────────────────────────────────────────
function CountdownTimer({ seconds, onExpired }) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    setRemaining(seconds);
  }, [seconds]);

  useEffect(() => {
    if (remaining <= 0) {
      onExpired?.();
      return;
    }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, onExpired]);

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  return (
    <span className={`otp-countdown ${remaining <= 30 ? "expiring" : ""}`}>
      {mm}:{ss}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Auth Modal
// ─────────────────────────────────────────────────────────────────────────────
export default function AuthModal({ isOpen, initialMode = "login", onClose, onAuthSuccess }) {
  // Mode: "login" | "register" | "verify" | "forgot" | "success"
  const [mode, setMode] = useState(initialMode);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Registration form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");

  // OTP verification state
  const [pendingUserId, setPendingUserId] = useState(null);
  const [pendingEmail, setPendingEmail] = useState("");
  const [pendingEmailMasked, setPendingEmailMasked] = useState("");
  const [pendingFullName, setPendingFullName] = useState("");
  const [otpValue, setOtpValue] = useState("      ");
  const [otpTimerKey, setOtpTimerKey] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [resendBusy, setResendBusy] = useState(false);

  // Success state
  const [createdUser, setCreatedUser] = useState(null);

  // ── Callbacks ─────────────────────────────────────────────────────────────
  const resetForm = useCallback(() => {
    setErrorMessage("");
    setSuccessMessage("");
    setOtpValue("      ");
  }, []);

  const switchMode = useCallback((newMode) => {
    resetForm();
    setMode(newMode);
  }, [resetForm]);

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      resetForm();
    }
  }, [initialMode, isOpen, resetForm]);

  // ── LOGIN ──────────────────────────────────────────────────────────────────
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
      if (err.code === "EMAIL_NOT_VERIFIED") {
        setPendingUserId(err.userId);
        setPendingEmail(email.trim());
        setPendingEmailMasked(email.trim().replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + "***" + c));
        setOtpTimerKey((k) => k + 1);
        setResendCooldown(60);
        // Auto-resend OTP for this user
        try { await resendOTP(err.userId); } catch {}
        setMode("verify");
      } else {
        setErrorMessage(err.message || "Failed to sign in. Please verify your credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  // ── REGISTER ──────────────────────────────────────────────────────────────
  const handleRegister = async (e) => {
    e.preventDefault();
    resetForm();
    if (!fullName.trim()) { setErrorMessage("Please enter your full name."); return; }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please provide a valid email address."); return;
    }
    if (password.length < 8) { setErrorMessage("Password must be at least 8 characters long."); return; }
    if (password !== confirmPassword) { setErrorMessage("Passwords do not match."); return; }

    setLoading(true);
    try {
      const data = await registerUser({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        company: company.trim() || undefined,
        role: role.trim() || undefined,
      });
      // Transition to OTP verification
      setPendingUserId(data.user_id);
      setPendingEmail(data.email);
      setPendingEmailMasked(data.email_masked);
      setPendingFullName(fullName.trim());
      setOtpTimerKey((k) => k + 1);
      setResendCooldown(60);
      setMode("verify");
    } catch (err) {
      setErrorMessage(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── VERIFY OTP ────────────────────────────────────────────────────────────
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    resetForm();
    const otp = otpValue.trim().replace(/\s/g, "");
    if (otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      setErrorMessage("Please enter the complete 6-digit verification code.");
      return;
    }
    setLoading(true);
    try {
      const data = await verifyEmailOTP(pendingUserId, otp);
      // Show success screen
      setCreatedUser({
        id: data.user_id,
        email: data.email,
        full_name: data.full_name || pendingFullName,
      });
      setMode("success");
    } catch (err) {
      setErrorMessage(err.message || "Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  };

  // ── RESEND OTP ────────────────────────────────────────────────────────────
  const handleResendOTP = async () => {
    if (!pendingUserId || resendBusy) return;
    setResendBusy(true);
    resetForm();
    try {
      await resendOTP(pendingUserId);
      setOtpValue("      ");
      setOtpTimerKey((k) => k + 1);
      setResendCooldown(60);
      setSuccessMessage("A new code has been sent to your email.");
    } catch (err) {
      setErrorMessage(err.message || "Failed to resend code. Please wait and try again.");
    } finally {
      setResendBusy(false);
    }
  };

  // ── FORGOT PASSWORD ───────────────────────────────────────────────────────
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

  if (!isOpen) return null;

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="auth-modal-overlay" onClick={onClose}>
      <div
        className="auth-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Authentication"
      >
        {/* Header */}
        <div className="auth-modal-header">
          <div className="auth-brand-badge">
            <ShieldCheck size={16} className="text-accent-blue" />
            <span>Norway Intelligence ID</span>
          </div>
          <button className="auth-modal-close" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Tab Switcher */}
        {(mode === "login" || mode === "register") && (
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

        {/* ═══════════════════════ LOGIN FORM ══════════════════════════════ */}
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
                <button type="button" className="auth-link-btn" onClick={() => switchMode("forgot")}>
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
            <button type="submit" className="btn btn-primary auth-submit-btn" disabled={loading}>
              {loading ? "Signing in…" : "Sign In to Platform"}
              {!loading && <ArrowRight size={14} />}
            </button>
            <div className="auth-footer-text">
              Don't have an enterprise account?{" "}
              <button type="button" className="auth-link-inline" onClick={() => switchMode("register")}>
                Register now
              </button>
            </div>
          </form>
        )}

        {/* ═══════════════════════ REGISTER FORM ═══════════════════════════ */}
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
            <button type="submit" className="btn btn-primary auth-submit-btn" disabled={loading}>
              {loading ? "Creating Account…" : "Create Account"}
              {!loading && <ArrowRight size={14} />}
            </button>
            <div className="auth-footer-text">
              Already have an account?{" "}
              <button type="button" className="auth-link-inline" onClick={() => switchMode("login")}>
                Sign in
              </button>
            </div>
          </form>
        )}

        {/* ═══════════════════════ OTP VERIFY SCREEN ═══════════════════════ */}
        {mode === "verify" && (
          <div className="auth-form otp-verify-view">
            <div className="otp-header-badge">
              <MailCheck size={28} className="otp-header-icon" />
              <h3 className="otp-title">Verify Your Email</h3>
            </div>

            <p className="otp-subtitle">
              We sent a 6-digit verification code to:
            </p>
            <div className="otp-email-display">
              <Mail size={13} />
              <span>{pendingEmailMasked || pendingEmail}</span>
            </div>

            <form onSubmit={handleVerifyOTP}>
              <OTPInputBoxes
                value={otpValue}
                onChange={setOtpValue}
                disabled={loading}
              />

              <button
                type="submit"
                className="btn btn-primary auth-submit-btn"
                disabled={loading || otpValue.replace(/\s/g, "").length !== 6}
                style={{ marginTop: "1rem" }}
              >
                {loading ? (
                  <><RefreshCw size={14} className="spin" /> Verifying…</>
                ) : (
                  <><KeyRound size={14} /> Verify Email</>
                )}
              </button>
            </form>

            <div className="otp-resend-row">
              <span className="otp-resend-label">Didn't receive it?</span>
              <button
                type="button"
                className="auth-link-btn otp-resend-btn"
                onClick={handleResendOTP}
                disabled={resendBusy}
              >
                {resendBusy ? "Sending…" : "Resend code"}
              </button>
            </div>

            <div className="otp-timer-row">
              <span className="otp-timer-label">Code expires in:</span>
              <CountdownTimer
                key={otpTimerKey}
                seconds={600}
                onExpired={() => setErrorMessage("Verification code has expired. Please request a new one.")}
              />
            </div>

            <div className="otp-back-row">
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => switchMode("login")}
              >
                ← Back to Sign In
              </button>
            </div>
          </div>
        )}

        {/* ═══════════════════════ SUCCESS SCREEN ══════════════════════════ */}
        {mode === "success" && createdUser && (
          <div className="auth-form auth-success-view">
            <div className="auth-success-icon">
              <UserCheck size={40} color="#22c55e" />
            </div>
            <h3 className="auth-success-title">Account Created</h3>
            <p className="auth-success-sub">Email verified successfully. Your account is now active.</p>

            <div className="auth-success-card">
              <div className="auth-success-row">
                <span className="auth-success-label">Account ID</span>
                <span className="auth-success-val" style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem" }}>
                  {createdUser.id}
                </span>
              </div>
              <div className="auth-success-row">
                <span className="auth-success-label">Email</span>
                <span className="auth-success-val">{createdUser.email}</span>
              </div>
              <div className="auth-success-row">
                <span className="auth-success-label">Name</span>
                <span className="auth-success-val">{createdUser.full_name}</span>
              </div>
            </div>

            <p className="auth-success-note">
              Your password was securely hashed. It is never stored in plaintext or sent via email.
            </p>

            <button
              type="button"
              className="btn btn-primary auth-submit-btn"
              onClick={() => switchMode("login")}
            >
              <ArrowRight size={14} /> Continue to Sign In
            </button>
          </div>
        )}

        {/* ═══════════════════════ FORGOT PASSWORD ═════════════════════════ */}
        {mode === "forgot" && (
          <form className="auth-form" onSubmit={handleForgot}>
            <div style={{ marginBottom: "0.85rem", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
              Enter the business email associated with your account. We will send you instructions
              to safely recover your credentials.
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
            <button type="submit" className="btn btn-primary auth-submit-btn" disabled={loading}>
              {loading ? "Sending…" : "Send Reset Instructions"}
            </button>
            <div className="auth-footer-text">
              Remember your credentials?{" "}
              <button type="button" className="auth-link-inline" onClick={() => switchMode("login")}>
                Back to Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
