"""
GitDecode — Authentication & Security
=====================================
Cryptographically verified Supabase JWT validation.

Supports BOTH:
1. **Modern asymmetric Supabase JWT Signing Keys** (``ES256`` / ``RS256``)
   verified against the project's public JWKS endpoint:
   ``{SUPABASE_URL}/auth/v1/.well-known/jwks.json``
   with cached key rotation via ``PyJWKClient``.
2. **Legacy symmetric HS256 JWT Secret** (only when a real, non-placeholder
   ``SUPABASE_JWT_SECRET`` is explicitly configured).

Never skips signature verification under any flag or environment.
"""

from __future__ import annotations

import logging
from functools import lru_cache

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt import PyJWKClient
from pydantic import BaseModel

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# OAuth2 scheme — extracts the Bearer token from the Authorization header.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

_PLACEHOLDER_JWT_SECRETS = {
    "",
    "your-jwt-secret-string",
    "changeme",
    "secret",
    "placeholder",
}

_ASYMMETRIC_ALGS = ("ES256", "RS256", "EdDSA")


class AuthenticatedUser(BaseModel):
    """Lightweight representation of the authenticated user from the JWT payload."""

    id: str
    email: str
    role: str
    github_username: str = ""
    candidate_usernames: list[str] = []


@lru_cache(maxsize=4)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    """Return a cached PyJWKClient with 1-hour key caching and automatic rotation lookup."""
    return PyJWKClient(
        jwks_url,
        cache_jwk_set=True,
        lifespan=3600,
        timeout=10,
    )


def _auth_error(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def verify_supabase_token(token: str) -> dict:
    """Decode and strictly verify a Supabase-issued JWT.

    Raises:
        HTTPException(401): If the algorithm is unsupported, signature verification
            fails, required claims are missing, audience/issuer mismatch, or the
            token is expired.
    """
    settings = get_settings()
    supabase_url = settings.SUPABASE_URL.rstrip("/")
    expected_issuer = f"{supabase_url}/auth/v1"
    jwks_url = (
        settings.SUPABASE_JWKS_URL.strip()
        or f"{expected_issuer}/.well-known/jwks.json"
    )

    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError:
        raise _auth_error("Malformed authentication token")

    alg = header.get("alg")
    if not isinstance(alg, str):
        raise _auth_error("Token header missing algorithm")

    try:
        if alg in _ASYMMETRIC_ALGS:
            jwks_client = _get_jwks_client(jwks_url)
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            return jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated",
                issuer=expected_issuer,
                options={
                    "verify_signature": True,
                    "verify_exp": True,
                    "verify_aud": True,
                    "verify_iss": True,
                    "require": ["exp", "sub"],
                },
            )

        if alg == "HS256":
            legacy_secret = settings.SUPABASE_JWT_SECRET.get_secret_value().strip()
            if legacy_secret.lower() in _PLACEHOLDER_JWT_SECRETS:
                logger.warning(
                    "Rejected HS256 token because SUPABASE_JWT_SECRET is unset or placeholder."
                )
                raise _auth_error("HS256 tokens are not accepted on this server")

            return jwt.decode(
                token,
                legacy_secret,
                algorithms=["HS256"],
                audience="authenticated",
                issuer=expected_issuer,
                options={
                    "verify_signature": True,
                    "verify_exp": True,
                    "verify_aud": True,
                    "verify_iss": True,
                    "require": ["exp", "sub"],
                },
            )

        raise _auth_error("Unsupported token signing algorithm")

    except jwt.ExpiredSignatureError:
        raise _auth_error("Token has expired")
    except jwt.InvalidAudienceError:
        raise _auth_error("Invalid token audience")
    except jwt.InvalidIssuerError:
        raise _auth_error("Invalid token issuer")
    except HTTPException:
        raise
    except jwt.PyJWKClientError as exc:
        logger.warning("JWKS key resolution failed: %s", exc)
        raise _auth_error("Could not validate credentials")
    except jwt.PyJWTError:
        raise _auth_error("Could not validate credentials")


def get_current_user(
    token: str = Depends(oauth2_scheme),
) -> AuthenticatedUser:
    """FastAPI dependency that extracts the strictly verified user from a JWT."""
    payload = verify_supabase_token(token)

    user_id = payload.get("sub")
    email = payload.get("email")
    role = payload.get("role")

    if not user_id or not email:
        raise _auth_error("Token payload is missing required claims (sub, email)")

    user_metadata = payload.get("user_metadata") or {}
    candidates = [
        user_metadata.get("preferred_username", ""),
        user_metadata.get("user_name", ""),
        user_metadata.get("full_name", ""),
        email.split("@")[0] if email else "",
    ]
    candidate_usernames = [c for c in candidates if c]
    github_username = candidate_usernames[0] if candidate_usernames else ""

    return AuthenticatedUser(
        id=user_id,
        email=email,
        role=role or "authenticated",
        github_username=github_username,
        candidate_usernames=candidate_usernames,
    )
