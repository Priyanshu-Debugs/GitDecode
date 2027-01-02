"""
GitDecode — GitHub Webhook Routes
=================================
Receives GitHub ``push`` events, verifies ``X-Hub-Signature-256``,
and queues an incremental sync ONLY for the specific pushed repo & branch.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
from typing import Any

import inngest
from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.api.dependencies import get_pg
from app.api.routes.repos import inngest_client
from app.core.config import get_settings
from app.db.pg_client import SupabasePGClient

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


def verify_github_signature(raw_body: bytes, signature_header: str | None, secret: str) -> bool:
    """Verify GitHub ``X-Hub-Signature-256`` header using constant-time comparison."""
    if not secret or not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(
        secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature_header)


@router.post(
    "/github",
    status_code=status.HTTP_202_ACCEPTED,
    summary="GitHub push webhook",
    description="Verifies X-Hub-Signature-256 and queues an incremental sync on push for matching repos.",
)
async def github_webhook(
    request: Request,
    pg: SupabasePGClient = Depends(get_pg),
) -> dict[str, Any]:
    settings = get_settings()
    webhook_secret = settings.GITHUB_WEBHOOK_SECRET.get_secret_value().strip()
    if not webhook_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GitHub webhook secret is not configured.",
        )

    raw_body = await request.body()
    signature = request.headers.get("X-Hub-Signature-256")
    if not verify_github_signature(raw_body, signature, webhook_secret):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature.",
        )

    event_type = (request.headers.get("X-GitHub-Event") or "").lower()
    if event_type == "ping":
        return {"status": "pong"}
    if event_type != "push":
        return {"status": "ignored", "event": event_type}

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid JSON payload.")

    if payload.get("deleted"):
        return {"status": "ignored", "reason": "branch_deleted"}

    ref = str(payload.get("ref") or "")
    if not ref.startswith("refs/heads/"):
        return {"status": "ignored", "reason": "not_a_branch_push"}
    pushed_branch = ref.removeprefix("refs/heads/")

    repo_url = (payload.get("repository") or {}).get("html_url")
    if not repo_url:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing repository.html_url.")

    tracked_repos = await pg.get_repos_by_url(repo_url)
    queued_ids: list[str] = []

    for repo_row in tracked_repos:
        tracked_branch = repo_row.get("branch") or "main"
        if tracked_branch != pushed_branch:
            continue
        if repo_row.get("status") in ("queued", "processing"):
            continue
        # Only incrementally sync repos that have already been initially indexed
        if not repo_row.get("last_synced_commit"):
            continue

        repo_id = repo_row["id"]
        user_id = repo_row["user_id"]
        await pg.update_repo_status(
            repo_id=repo_id,
            user_id=user_id,
            status="queued",
            detailed_status="queued",
            error_message=None,
        )
        await inngest_client.send(
            inngest.Event(
                name="repo/sync.requested",
                data={
                    "repo_id": repo_id,
                    "user_id": user_id,
                    "repo_url": repo_row["github_url"],
                    "branch": tracked_branch,
                    "trigger": "webhook",
                },
            )
        )
        queued_ids.append(repo_id)

    return {
        "status": "queued" if queued_ids else "ignored",
        "branch": pushed_branch,
        "queued_repos": queued_ids,
    }
