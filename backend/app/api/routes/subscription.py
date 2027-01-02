"""
GitDecode — Subscription API Router
===================================
Endpoints to check current subscription details.
Self-service Pro upgrades are strictly disabled; Pro access must be granted
via verified admin approval or payment processing.
"""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.api.dependencies import require_auth, get_pg, AuthenticatedUser
from app.db.pg_client import SupabasePGClient
from app.services.subscription import get_user_plan, get_plan_limits

router = APIRouter(prefix="/subscription", tags=["subscription"])


class UpgradeRequest(BaseModel):
    plan: Literal["free", "pro"]


@router.get(
    "",
    summary="Get user subscription info",
    description="Retrieve the current user's subscription tier, started/expiration times, and plan rate limits.",
)
async def get_subscription(
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict:
    plan = await get_user_plan(pg, user.id)
    limits = get_plan_limits(plan)

    sub_row = await pg.get_user_subscription(user.id)

    return {
        "plan": plan,
        "is_pro": plan == "pro",
        "limits": limits,
        "started_at": sub_row.get("started_at") if sub_row else None,
        "expires_at": sub_row.get("expires_at") if sub_row else None,
    }


@router.post(
    "/upgrade",
    summary="Change user subscription plan",
    description="Allows self-downgrade to 'free'. Self-service upgrades to 'pro' are disabled.",
)
async def upgrade_subscription(
    request: UpgradeRequest,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict:
    if request.plan == "pro":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Self-service Pro upgrades are disabled. Please submit a Pro upgrade request.",
        )

    await pg.upsert_user_subscription(user_id=user.id, plan="free", expires_at=None)
    limits = get_plan_limits("free")

    return {
        "status": "success",
        "message": "Subscription updated to free.",
        "plan": "free",
        "is_pro": False,
        "limits": limits,
    }
