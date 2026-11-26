"""Transactional email service for OTP delivery and account notifications.

Credentials are loaded strictly from server-side environment variables.
No secrets are ever exposed to the frontend or log files.
"""
from __future__ import annotations

import logging
import os
import smtplib
import ssl
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# SMTP Configuration — loaded from environment only
# ---------------------------------------------------------------------------
SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME: Optional[str] = os.getenv("SMTP_USERNAME") or None
SMTP_PASSWORD: Optional[str] = os.getenv("SMTP_PASSWORD") or None
SMTP_FROM_NAME: str = os.getenv("SMTP_FROM_NAME", "Norway Intelligence")
SMTP_FROM_EMAIL: str = os.getenv("SMTP_FROM_EMAIL", "noreply@norwayintelligence.no")
SMTP_TLS: bool = os.getenv("SMTP_TLS", "true").lower() == "true"

EMAIL_ENABLED: bool = bool(SMTP_USERNAME and SMTP_PASSWORD)


def _build_otp_html(otp: str, full_name: str, expires_minutes: int = 10) -> str:
    """Build a clean HTML email body for OTP delivery."""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>Verify Your Email — Norway Intelligence</title>
</head>
<body style="margin:0;padding:0;background:#0f1117;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f1117;padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" style="max-width:480px;background:#1a1d27;border-radius:12px;border:1px solid rgba(59,130,246,0.2);overflow:hidden;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#1e3a5f,#1a2744);padding:28px 32px;text-align:center;">
            <div style="font-size:13px;font-weight:600;color:#60a5fa;letter-spacing:0.1em;text-transform:uppercase;margin-bottom:4px;">
              🛡 Norway Intelligence
            </div>
            <div style="font-size:22px;font-weight:800;color:#f1f5f9;">
              Verify Your Email
            </div>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:32px;">
            <p style="color:#94a3b8;font-size:14px;margin:0 0 16px;">
              Hello{f' {full_name}' if full_name else ''},
            </p>
            <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;">
              Use the verification code below to complete your account registration.
              This code is valid for <strong style="color:#f1f5f9;">{expires_minutes} minutes</strong>.
            </p>
            <!-- OTP Box -->
            <div style="background:#111827;border:2px solid #3b82f6;border-radius:10px;padding:24px;text-align:center;margin-bottom:24px;">
              <div style="font-size:11px;color:#60a5fa;letter-spacing:0.12em;text-transform:uppercase;font-weight:600;margin-bottom:10px;">
                Your Verification Code
              </div>
              <div style="font-size:38px;font-weight:800;color:#f1f5f9;letter-spacing:0.35em;font-family:'Courier New',monospace;">
                {otp}
              </div>
            </div>
            <p style="color:#64748b;font-size:12px;margin:0 0 8px;">
              ⚠ Do not share this code with anyone. Norway Intelligence staff will never ask for it.
            </p>
            <p style="color:#64748b;font-size:12px;margin:0;">
              If you did not create an account, you can safely ignore this email.
            </p>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#111827;padding:18px 32px;border-top:1px solid rgba(255,255,255,0.06);">
            <p style="color:#475569;font-size:11px;margin:0;text-align:center;">
              Norway Company Intelligence Platform · Brønnøysundregistrene Data
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


def send_otp_email(to_email: str, otp: str, full_name: str = "", expires_minutes: int = 10) -> bool:
    """
    Send an OTP verification email.

    Returns True on success, False on failure.
    In development (EMAIL_ENABLED=False), logs the OTP to stdout instead of sending.
    The OTP is NEVER written to logs at INFO level or above in production.
    """
    subject = "Verify your Norway Intelligence account"
    html_body = _build_otp_html(otp, full_name, expires_minutes)
    text_body = (
        f"Hello {full_name or ''},\n\n"
        f"Your verification code is: {otp}\n\n"
        f"This code expires in {expires_minutes} minutes.\n\n"
        "Do not share this code with anyone.\n\n"
        "— Norway Intelligence Platform"
    )

    if not EMAIL_ENABLED:
        # Development fallback: print OTP to console only (not to log files)
        print(f"\n{'='*60}")
        print(f"  [DEV-ONLY] Email OTP for {to_email}: {otp}")
        print(f"  Configure SMTP_USERNAME/SMTP_PASSWORD to enable real email.")
        print(f"{'='*60}\n")
        logger.info("OTP email simulated (SMTP not configured). Recipient: %s", to_email)
        return True

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
        msg["To"] = to_email
        msg.attach(MIMEText(text_body, "plain", "utf-8"))
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        if SMTP_TLS:
            context = ssl.create_default_context()
            with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
                server.ehlo()
                server.starttls(context=context)
                server.login(SMTP_USERNAME, SMTP_PASSWORD)
                server.sendmail(SMTP_FROM_EMAIL, to_email, msg.as_string())
        else:
            with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT) as server:
                server.login(SMTP_USERNAME, SMTP_PASSWORD)
                server.sendmail(SMTP_FROM_EMAIL, to_email, msg.as_string())

        logger.info("OTP email sent successfully to %s", to_email)
        return True

    except Exception as exc:
        logger.error("Failed to send OTP email to %s: %s", to_email, type(exc).__name__)
        return False
