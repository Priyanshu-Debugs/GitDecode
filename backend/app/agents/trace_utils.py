"""Helpers for dispatching real-time trace steps over LangGraph custom events."""

import logging
from typing import Any

from langchain_core.callbacks import adispatch_custom_event

logger = logging.getLogger(__name__)


async def emit_trace(
    step_id: str,
    title: str,
    summary: str = "",
    status: str = "active",
    details: list[str] | None = None,
    substeps: list[dict[str, Any]] | None = None,
    duration_ms: int | None = None,
) -> None:
    """Emit a structured trace step event during streaming without failing non-streaming runs."""
    payload: dict[str, Any] = {
        "id": step_id,
        "title": title,
        "summary": summary,
        "status": status,
        "details": details or [],
        "substeps": substeps or [],
    }
    if duration_ms is not None:
        payload["duration_ms"] = duration_ms
    try:
        await adispatch_custom_event("gitdecode_trace", payload)
    except Exception as exc:
        logger.debug("Skipping trace event %s: %s", step_id, exc)


async def emit_sources(sources: list[dict[str, Any]]) -> None:
    """Emit resolved source references early during streaming."""
    try:
        await adispatch_custom_event("gitdecode_sources", sources)
    except Exception as exc:
        logger.debug("Skipping early sources event: %s", exc)
