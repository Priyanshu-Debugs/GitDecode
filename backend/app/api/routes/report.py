"""
GitDecode — Codebase Report API Router
======================================
Endpoints for generating, fetching, deleting, and checking rate limits
for multi-agent codebase analysis reports via LangGraph & SSE.
"""

import asyncio
import json
import logging
import re
from typing import Any, AsyncGenerator, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status, Response
from fastapi.responses import StreamingResponse

from pydantic import BaseModel, Field
from app.api.dependencies import get_pg, require_auth, AuthenticatedUser
from app.core.rate_limit import enforce_rate_limit
from app.db.pg_client import SupabasePGClient
from app.schemas.responses import CodebaseReportResponse, ErrorResponse
from app.agents.report_graph import report_graph
from app.core.config import get_settings
from app.services.subscription import get_user_plan

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/repos/{repo_id}/report", tags=["reports"])


class PDFExportRequest(BaseModel):
    markdown: str = Field(..., min_length=1, max_length=500_000)
    repo_name: str = Field(default="Repository", min_length=1, max_length=120)
    created_at: Optional[str] = Field(default=None, max_length=64)


def sse_event(event_type: str, content: Any) -> str:
    """Format data payload as Server-Sent Event (SSE)."""
    data = json.dumps({"type": event_type, "content": content})
    return f"data: {data}\n\n"


@router.post(
    "/generate",
    responses={
        200: {"description": "Server-Sent Events stream of report generation progress."},
        400: {"model": ErrorResponse, "description": "Invalid repository or missing graph data."},
        429: {"model": ErrorResponse, "description": "Monthly report limit reached."},
    },
)
async def generate_report(
    repo_id: UUID,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> StreamingResponse:
    """Trigger multi-agent codebase report generation via SSE stream."""
    repo_str = str(repo_id)
    settings = get_settings()

    # 1. Verify repository exists and is completed BEFORE consuming quota
    repo_row = await pg.get_repo(repo_str, user.id)
    if not repo_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Repository not found.",
        )
    if repo_row.get("status") != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Repository indexing is still processing or failed. Please wait until indexing completes.",
        )

    # 2. Check and reserve quota upfront to prevent concurrent TOCTOU bypass
    plan = await get_user_plan(pg, user.id)
    if plan != "pro":
        allowed = await pg.check_and_reserve_report_quota(user.id, repo_str, limit=settings.FREE_MONTHLY_REPORT_LIMIT)
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Report generation limit reached (2 reports per repository per month). Upgrade to Pro for unlimited reports.",
            )

    async def event_generator() -> AsyncGenerator[str, None]:
        try:
            yield sse_event("stage", "Analyzing repository graph structure & metadata...")
            await asyncio.sleep(0.5)

            # Invoke LangGraph report pipeline
            initial_state = {
                "repo_id": repo_str,
                "user_id": user.id,
                "repo_name": repo_row.get("github_url", "").rstrip("/").split("/")[-1] or "Repository",
                "llm_config": None,
                "sections": [],
            }

            final_report_md = ""
            plan_data = None
            total_sections = 0
            completed_sections = 0

            async for event in report_graph.astream(initial_state):
                for node_name, output in event.items():
                    if node_name == "planner":
                        repo_type = output.get("report_type", "fullstack")
                        key_tech = output.get("key_technologies", [])
                        yield sse_event("stage", f"Repository classified as '{repo_type}' ({', '.join(key_tech[:3])})")
                        yield sse_event(
                            "report_type",
                            {"report_type": repo_type, "key_technologies": key_tech},
                        )
                        await asyncio.sleep(0.3)

                    elif node_name == "orchestrator":
                        plan_data = output.get("plan")
                        if plan_data and "sections" in plan_data:
                            total_sections = len(plan_data["sections"])
                            yield sse_event("stage", f"Report plan created: {total_sections} detailed sections")
                            yield sse_event("plan", plan_data)
                        await asyncio.sleep(0.3)

                    elif node_name == "section_worker":
                        completed_sections += 1
                        sec_list = output.get("sections", [])
                        sec_title = f"Section {completed_sections}"
                        if sec_list:
                            sec_id = sec_list[0][0]
                            if plan_data and "sections" in plan_data:
                                for s in plan_data["sections"]:
                                    if s.get("id") == sec_id:
                                        sec_title = s.get("title", sec_title)
                                        break
                        yield sse_event("stage", f"Writing section {completed_sections}/{total_sections}: {sec_title}...")
                        yield sse_event(
                            "section_complete",
                            {"completed": completed_sections, "total": total_sections, "title": sec_title},
                        )

                    elif node_name == "reducer":
                        yield sse_event("stage", "Polishing final report & compiling diagrams...")
                        final_report_md = output.get("final_report", "")

            # Save report to DB
            if final_report_md:
                logger.info("Saving generated report for repo_id %s to Supabase", repo_str)
                await pg.save_report(repo_str, user.id, final_report_md, plan_data)

                yield sse_event("report", final_report_md)
                yield sse_event("stage", "Codebase Report complete!")
            else:
                yield sse_event("error", "Failed to compile final report content.")

            yield sse_event("done", "")

        except Exception as e:
            logger.exception("Error during report generation: %s", str(e))
            yield sse_event("error", "Report generation failed. Please try again.")
            yield sse_event("done", "")

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get(
    "",
    response_model=CodebaseReportResponse,
    responses={
        404: {"model": ErrorResponse, "description": "No saved report found for this repository."},
    },
)
async def get_report(
    repo_id: UUID,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> Any:
    """Fetch the cached codebase report for a repository."""
    report = await pg.get_report(str(repo_id), user.id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No report found for this repository.",
        )
    return report


@router.delete(
    "",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_report(
    repo_id: UUID,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> Response:
    """Delete the saved report for a repository."""
    await pg.delete_report(str(repo_id), user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/rate-limit",
    responses={200: {"description": "Report rate limit status."}},
)
async def get_report_rate_limit_status(
    repo_id: UUID,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict[str, Any]:
    """Get report generation rate limit status for the current repository."""
    settings = get_settings()
    status_dict = await pg.get_report_rate_limit_status(user.id, str(repo_id))
    plan = await get_user_plan(pg, user.id)
    is_pro = plan == "pro"
    if is_pro:
        status_dict["can_generate"] = True
    status_dict["is_developer"] = is_pro
    status_dict["is_pro"] = is_pro
    return status_dict


@router.post(
    "/export-pdf",
    responses={200: {"description": "Generated PDF binary stream"}},
)
async def export_pdf(
    repo_id: UUID,
    payload: PDFExportRequest,
    request: Request,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> Response:
    """Generate and stream a sanitized A4 PDF from Markdown content."""
    enforce_rate_limit(request, "pdf_export", max_requests=10, window_seconds=60, subject=user.id)

    repo_row = await pg.get_repo(str(repo_id), user.id)
    if not repo_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Repository not found.",
        )

    safe_filename = re.sub(r"[^A-Za-z0-9._-]", "_", payload.repo_name).strip("._-")[:80] or "repository"
    is_local = str(repo_row.get("github_url") or "").startswith("local://")

    try:
        from app.services.pdf_generator import generate_pdf_from_markdown
        pdf_bytes = await asyncio.to_thread(
            generate_pdf_from_markdown,
            payload.markdown,
            safe_filename,
            payload.created_at,
            not is_local,
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{safe_filename}_codebase_report.pdf"',
                "X-Content-Type-Options": "nosniff",
            },
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(ve),
        )
    except Exception:
        logger.exception("PDF generation failed for repo %s", repo_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate PDF report.",
        )

