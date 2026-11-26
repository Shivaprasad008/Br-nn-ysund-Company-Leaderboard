"""Authentication and user management domain."""
from backend.domains.auth.router import router, get_current_user
from backend.domains.auth.repository import init_auth_tables
from backend.domains.auth.security import hash_password, verify_password, generate_session_token
from backend.domains.auth.schemas import (
    RegisterRequest, LoginRequest, ForgotPasswordRequest,
    VerifyEmailRequest, ResendOTPRequest,
    UserProfileResponse, AuthSuccessResponse,
    RegisterPendingResponse, VerifyEmailSuccessResponse
)

__all__ = [
    "router",
    "init_auth_tables",
    "get_current_user",
    "hash_password",
    "verify_password",
    "generate_session_token",
    "RegisterRequest",
    "LoginRequest",
    "ForgotPasswordRequest",
    "VerifyEmailRequest",
    "ResendOTPRequest",
    "UserProfileResponse",
    "AuthSuccessResponse",
    "RegisterPendingResponse",
    "VerifyEmailSuccessResponse",
]
