"""Pydantic schemas for authentication, user profiles, and email OTP verification."""
from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100, description="User's full name")
    email: str = Field(..., description="Valid corporate or personal email address")
    password: str = Field(..., min_length=8, max_length=128, description="Password (at least 8 characters)")
    company: Optional[str] = Field(None, max_length=100, description="Organization / Employer")
    role: Optional[str] = Field(None, max_length=100, description="Job title or functional role")


class LoginRequest(BaseModel):
    email: str
    password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class VerifyEmailRequest(BaseModel):
    user_id: str = Field(..., description="User ID returned at registration")
    otp: str = Field(..., min_length=6, max_length=6, description="6-digit OTP from verification email")


class ResendOTPRequest(BaseModel):
    user_id: str = Field(..., description="User ID to resend OTP for")


class UserProfileResponse(BaseModel):
    id: str
    full_name: str
    email: str
    company: Optional[str]
    role: Optional[str]
    email_verified: bool = False
    created_at: str


class RegisterPendingResponse(BaseModel):
    """Returned after registration — user must verify email before login is allowed."""
    user_id: str
    email: str
    email_masked: str
    message: str


class VerifyEmailSuccessResponse(BaseModel):
    """Returned after successful OTP verification."""
    user_id: str
    email: str
    full_name: str
    message: str


class AuthSuccessResponse(BaseModel):
    token: str
    expires_at: str
    user: UserProfileResponse
