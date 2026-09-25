"""Pydantic schemas for authentication and user profiles."""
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


class UserProfileResponse(BaseModel):
    id: str
    full_name: str
    email: str
    company: Optional[str]
    role: Optional[str]
    created_at: str


class AuthSuccessResponse(BaseModel):
    token: str
    expires_at: str
    user: UserProfileResponse
