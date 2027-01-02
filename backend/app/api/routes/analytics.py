"""
GitDecode — Analytics & Visitor Telemetry API Router
=====================================================
Public rate-limited pageview beaconing and admin-only analytics data.
"""

import hashlib
import logging
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel, Field

from app.api.dependencies import get_pg
from app.api.routes.admin import require_admin
from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit, get_client_ip
from app.db.pg_client import SupabasePGClient

logger = logging.getLogger(__name__)

router = APIRouter(tags=["analytics"])


class PageViewRequest(BaseModel):
    """Bounded schema for pageview ping."""
    path: str = Field(..., min_length=1, max_length=256)
    referrer: Optional[str] = Field(default=None, max_length=512)


@router.post(
    "/analytics/pageview",
    status_code=status.HTTP_200_OK,
    summary="Record pageview ping",
    description="Lightweight rate-limited endpoint to record an anonymous page visit.",
)
async def record_page_view(
    body: PageViewRequest,
    request: Request,
    pg: SupabasePGClient = Depends(get_pg),
) -> dict[str, str]:
    """Extract client IP safely, compute daily anonymized visitor hash, and log pageview."""
    settings = get_settings()
    enforce_rate_limit(
        request,
        scope="analytics_pageview",
        max_requests=60,
        window_seconds=60,
        trust_forwarded=settings.TRUST_PROXY_HEADERS,
    )

    client_ip = get_client_ip(request, trust_forwarded=settings.TRUST_PROXY_HEADERS)
    raw_str = f"{client_ip}-{date.today().isoformat()}"
    visitor_hash = hashlib.sha256(raw_str.encode("utf-8")).hexdigest()[:16]

    clean_path = body.path.split("?")[0].split("#")[0].strip() or "/"
    if not clean_path.startswith("/"):
        clean_path = "/" + clean_path
    clean_path = clean_path[:256]

    clean_referrer = body.referrer.strip()[:512] if body.referrer else None

    await pg.record_page_view(
        path=clean_path,
        visitor_hash=visitor_hash,
        referrer=clean_referrer,
    )

    return {"status": "ok"}


@router.get(
    "/admin/analytics",
    summary="Get Admin Telemetry & Graph Analytics",
    description="Returns 14-day traffic timeline, page popularity, and system KPIs for the admin dashboard.",
)
async def get_admin_analytics(
    _admin: dict = Depends(require_admin),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict:
    """Fetch complete telemetry dictionary."""
    return await pg.get_admin_analytics_data()
