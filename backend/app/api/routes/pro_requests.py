"""
GitDecode — Pro Upgrade Request API Router
==========================================
User-facing endpoints for submitting and checking Pro upgrade requests.
Promo/coupon codes are loaded from the ``PRO_COUPON_CODES`` environment
variable (comma-separated) rather than hardcoded in source.
"""

import hmac
import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.api.dependencies import require_auth, get_pg, AuthenticatedUser
from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit
from app.db.pg_client import SupabasePGClient
from app.services.email_service import send_pro_request_notification_email

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/pro-requests", tags=["pro-requests"])


def _clean_single_line(value: str) -> str:
    return value.replace("\r", " ").replace("\n", " ").strip()


def _is_valid_coupon(submitted: str) -> bool:
    settings = get_settings()
    allowed = [
        c.strip().upper()
        for c in (settings.PRO_COUPON_CODES or "").split(",")
        if c.strip()
    ]
    if not allowed:
        return False
    candidate = submitted.strip().upper().encode("utf-8")
    matched = False
    for code in allowed:
        if hmac.compare_digest(candidate, code.encode("utf-8")):
            matched = True
    return matched


class ProRequestCreate(BaseModel):
    """Schema for submitting a new Pro upgrade request."""
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    mobile: str = Field(..., min_length=4, max_length=32)
    email: str = Field(..., min_length=3, max_length=254)
    address: str = Field(..., min_length=1, max_length=500)
    coupon_code: str = Field(..., min_length=1, max_length=64)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Submit a Pro upgrade request",
    description="Submit a request to upgrade to the Pro plan using a valid promo code.",
)
async def create_pro_request(
    body: ProRequestCreate,
    request: Request,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict:
    enforce_rate_limit(request, "pro_request", max_requests=5, window_seconds=3600, subject=user.id)

    settings = get_settings()
    if not (settings.PRO_COUPON_CODES or "").strip():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Promo code upgrades are currently unavailable.",
        )

    # 1. Validate coupon code using constant-time comparison
    if not _is_valid_coupon(body.coupon_code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid coupon code. Please enter a valid coupon code.",
        )

    # 2. Check for existing pending or approved request
    existing = await pg.get_pro_request_by_user(user.id)
    if existing:
        if existing["status"] == "pending":
            return {
                "status": "already_pending",
                "message": "You already have a pending Pro request. Our team is reviewing it.",
                "request": existing,
            }
        if existing["status"] == "approved":
            return {
                "status": "already_approved",
                "message": "Your Pro subscription is already active!",
                "request": existing,
            }

    # 3. Validate all required fields are non-empty after trimming/CR-LF sanitization
    cleaned = {
        "first_name": _clean_single_line(body.first_name),
        "last_name": _clean_single_line(body.last_name),
        "mobile": _clean_single_line(body.mobile),
        "email": _clean_single_line(body.email).lower(),
        "address": body.address.strip(),
        "coupon_code": _clean_single_line(body.coupon_code).upper(),
    }
    for field_name in ("first_name", "last_name", "mobile", "email", "address"):
        if not cleaned[field_name]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{field_name.replace('_', ' ').title()} is required.",
            )

    try:
        from email_validator import validate_email as ev_validate
        cleaned["email"] = ev_validate(cleaned["email"], check_deliverability=False).normalized
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid contact email address.",
        )

    # 4. Insert the request
    data = {
        "user_id": user.id,
        "github_username": _clean_single_line(user.github_username),
        "github_email": _clean_single_line(user.email),
        **cleaned,
        "status": "pending",
    }

    request_row = await pg.insert_pro_request(data)

    # 5. Send notification email to gitdecode.support@gmail.com
    try:
        await send_pro_request_notification_email(data)
    except Exception as e:
        logger.warning("Failed to send Pro request admin email: %s", str(e))

    return {
        "status": "submitted",
        "message": "Your Pro request has been submitted! Our team will review it and notify you via email.",
        "request": request_row,
    }


@router.get(
    "/status",
    summary="Check Pro request status",
    description="Check if the current user has a pending, approved, or rejected Pro request.",
)
async def get_pro_request_status(
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict:
    existing = await pg.get_pro_request_by_user(user.id)
    if not existing:
        return {"has_request": False, "status": None, "request": None}

    return {
        "has_request": True,
        "status": existing["status"],
        "request": existing,
    }
