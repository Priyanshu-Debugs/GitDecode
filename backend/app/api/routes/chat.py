"""
GitDecode — Chat API Routes
============================
Endpoints for the AI code assistant chat feature.

Endpoints:
    POST /api/v1/chat/send          — Send a message and get an AI response
    GET  /api/v1/chat/history       — Get chat history for a session
    GET  /api/v1/chat/sessions      — List chat sessions for a repo
"""

import logging
import re
import time
from uuid import UUID, uuid4
import json
import asyncio
from typing import Any, AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from langchain_core.messages import HumanMessage

from app.api.dependencies import require_auth, get_pg, AuthenticatedUser
from app.db.pg_client import SupabasePGClient
from app.schemas.requests import ChatMessageSend, ChatFeedbackRequest
from app.schemas.responses import ChatMessageResponse, ChatHistoryResponse, ErrorResponse
from app.agents.graph import graph as agent_graph
from app.core.config import settings
from app.services.subscription import get_user_plan, get_plan_limits


logger = logging.getLogger(__name__)

_THINK_TAGS = ("think", "thinking", "thought", "reasoning")
_OPEN_THINK_RE = re.compile(r"^<(think|thinking|thought|reasoning)(?:\s[^>]*)?>", re.IGNORECASE)
_CLOSE_THINK_RES = {
    tag: re.compile(rf"</{tag}\s*>", re.IGNORECASE)
    for tag in _THINK_TAGS
}


def _extract_visible_text(content: Any) -> str:
    """Extract user-visible text from LangChain message content, skipping native thought blocks."""
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict):
                if block.get("thought") is True:
                    continue
                if block.get("type") in ("thinking", "thought", "reasoning"):
                    continue
                text = block.get("text")
                if isinstance(text, str):
                    parts.append(text)
        return "".join(parts)
    return str(content)


class _LeadingThinkFilter:
    """Strips leading <think>/<thinking>/<thought>/<reasoning> blocks across streamed chunks."""

    def __init__(self) -> None:
        self._buf = ""
        self._in_tag: str | None = None
        self._started_output = False

    def feed(self, text: str) -> str:
        if not text:
            return ""
        if self._started_output:
            return text

        self._buf += text
        out_parts: list[str] = []

        while self._buf and not self._started_output:
            if self._in_tag is not None:
                match = _CLOSE_THINK_RES[self._in_tag].search(self._buf)
                if match:
                    self._buf = self._buf[match.end():]
                    self._in_tag = None
                    continue
                keep = len(f"</{self._in_tag}>") + 4
                if len(self._buf) > keep:
                    self._buf = self._buf[-keep:]
                break

            stripped = self._buf.lstrip()
            if not stripped:
                self._buf = ""
                break

            self._buf = stripped
            open_match = _OPEN_THINK_RE.match(self._buf)
            if open_match:
                self._in_tag = open_match.group(1).lower()
                self._buf = self._buf[open_match.end():]
                continue

            if self._could_be_open_tag_prefix(self._buf):
                break

            self._started_output = True
            out_parts.append(self._buf)
            self._buf = ""

        return "".join(out_parts)

    def finish(self) -> str:
        if self._started_output:
            return ""
        if self._in_tag is not None:
            self._buf = ""
            self._in_tag = None
            return ""
        rem = self._buf.lstrip()
        self._buf = ""
        if rem:
            self._started_output = True
        return rem

    @staticmethod
    def _could_be_open_tag_prefix(s: str) -> bool:
        if not s.startswith("<"):
            return False
        lower = s.lower()
        for tag in _THINK_TAGS:
            if f"<{tag}>".startswith(lower):
                return True
            if lower.startswith(f"<{tag}") and ">" not in lower:
                return True
        return False


def _strip_leading_think_blocks(text: str) -> str:
    """Remove any leading <think>/<thinking>/<thought>/<reasoning> blocks from a full response."""
    think_filter = _LeadingThinkFilter()
    return think_filter.feed(text) + think_filter.finish()


def _build_lc_history(history: list[dict[str, Any]], current_message: str) -> list[Any]:
    """Convert stored chat history (excluding the newly inserted message) to LangChain messages."""
    from langchain_core.messages import HumanMessage as HM, AIMessage as AIM

    lc_messages: list[Any] = []
    for msg in history[:-1]:
        if msg["role"] == "user":
            lc_messages.append(HM(content=msg["content"]))
        else:
            lc_messages.append(AIM(content=_strip_leading_think_blocks(msg["content"])))
    lc_messages.append(HumanMessage(content=current_message))
    return lc_messages

router = APIRouter(
    prefix="/chat",
    tags=["chat"],
    responses={
        401: {"model": ErrorResponse, "description": "Not authenticated"},
    },
)


@router.post(
    "/send",
    response_model=ChatMessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Send a chat message",
    description="Sends a user message to the AI code assistant and returns "
    "the assistant's response. The message is processed by the LangGraph "
    "multi-agent pipeline (supervisor → QA / visualizer / blast radius / guardrail).",
)
async def send_message(
    request: ChatMessageSend,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> ChatMessageResponse:
    """Send a chat message and receive an AI-generated response."""
    session_id = str(request.session_id or uuid4())

    # Check rate limits for default model
    is_default = not request.llm_config or not request.llm_config.api_key
    if is_default:
        plan = await get_user_plan(pg, user.id)
        limits = get_plan_limits(plan)
        allowed = await pg.check_and_increment_rate_limit(
            user_id=user.id,
            repo_id=str(request.repo_id),
            daily_limit=limits["daily_msg_limit"],
            monthly_limit=limits["monthly_msg_limit"],
        )
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail="You have reached your daily message limit for this repository. Upgrade to Pro for unlimited messages."
            )

    # 1. Persist the user message
    user_msg = await pg.insert_chat_message(
        user_id=user.id,
        repo_id=str(request.repo_id),
        session_id=session_id,
        role="user",
        content=request.message,
    )

    # 2. Load chat history for context
    history = await pg.get_chat_history(
        session_id=session_id,
        user_id=user.id,
        limit=20,
    )

    # Build LangChain messages from history (exclude current message)
    lc_messages = _build_lc_history(history, request.message)

    # 3. Invoke the LangGraph agent pipeline
    try:
        result = await agent_graph.ainvoke({
            "messages": lc_messages,
            "user_query": request.message,
            "repo_id": str(request.repo_id),
            "user_id": user.id,
            "routing_decision": None,
            "llm_config": request.llm_config.model_dump() if request.llm_config else None,
        })

        # Extract the assistant's response (last message), stripping any thinking blocks
        raw_content = result["messages"][-1].content
        if hasattr(raw_content, "content"):
            raw_content = raw_content.content
        ai_response = _strip_leading_think_blocks(_extract_visible_text(raw_content))
    except Exception as e:
        logger.exception("Agent pipeline failed: %s", str(e))
        ai_response = (
            "I encountered an error processing your request. "
            "Please try again or rephrase your question."
        )

    # 4. Persist the assistant response
    assistant_msg = await pg.insert_chat_message(
        user_id=user.id,
        repo_id=str(request.repo_id),
        session_id=session_id,
        role="assistant",
        content=str(ai_response),
    )

    return ChatMessageResponse(
        message_id=assistant_msg["id"],
        session_id=assistant_msg["session_id"],
        role="assistant",
        content=str(ai_response),
        created_at=assistant_msg["created_at"],
    )


@router.post(
    "/stream",
    summary="Stream chat message with thoughts",
    description="Stream thought process and then the final answer.",
)
async def stream_message(
    request: ChatMessageSend,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
):
    session_id = str(request.session_id or uuid4())

    # Check rate limits for default model
    is_default = not request.llm_config or not request.llm_config.api_key
    if is_default:
        plan = await get_user_plan(pg, user.id)
        limits = get_plan_limits(plan)
        allowed = await pg.check_and_increment_rate_limit(
            user_id=user.id,
            repo_id=str(request.repo_id),
            daily_limit=limits["daily_msg_limit"],
            monthly_limit=limits["monthly_msg_limit"],
        )
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail="You have reached your daily message limit for this repository. Upgrade to Pro for unlimited messages."
            )

    async def event_generator() -> AsyncGenerator[str, None]:
        user_msg = await pg.insert_chat_message(
            user_id=user.id,
            repo_id=str(request.repo_id),
            session_id=session_id,
            role="user",
            content=request.message,
        )

        yield f"data: {json.dumps({'type': 'user_message_id', 'content': user_msg['id'], 'session_id': session_id})}\n\n"

        yield f"data: {json.dumps({'type': 'thought', 'content': 'Analyzing query...'})}\n\n"

        history = await pg.get_chat_history(session_id=session_id, user_id=user.id, limit=20)
        lc_messages = _build_lc_history(history, request.message)

        final_response_text = ""
        final_sources = []
        trace_steps: list[dict[str, Any]] = []
        step_started_at: dict[str, float] = {}
        saw_stream_chunks = False
        streamed_tokens = False
        think_filter = _LeadingThinkFilter()
        routed_decision = "Unknown"

        def _upsert_trace(step: dict[str, Any]) -> None:
            for idx, existing in enumerate(trace_steps):
                if existing.get("id") == step.get("id"):
                    trace_steps[idx] = step
                    return
            trace_steps.append(step)

        try:
            # Emit initial active routing step
            step_started_at["supervisor"] = time.perf_counter()
            supervisor_start_step = {
                "id": "supervisor",
                "title": "Intent routing",
                "summary": "Classifying your question and selecting the best agent...",
                "status": "active",
                "details": [],
                "substeps": [],
            }
            _upsert_trace(supervisor_start_step)
            yield f"data: {json.dumps({'type': 'trace', 'content': supervisor_start_step})}\n\n"

            # We stream events to yield tokens, sources, and structured trace steps
            async for event in agent_graph.astream_events({
                "messages": lc_messages,
                "user_query": request.message,
                "repo_id": str(request.repo_id),
                "user_id": user.id,
                "routing_decision": None,
                "routing_reason": None,
                "llm_config": request.llm_config.model_dump() if request.llm_config else None,
            }, version="v2"):
                kind = event.get("event")
                name = event.get("name")

                if kind == "on_custom_event":
                    if name == "gitdecode_trace":
                        custom_step = event.get("data")
                        if isinstance(custom_step, dict) and custom_step.get("id"):
                            step_id = str(custom_step["id"])
                            if custom_step.get("status") == "active":
                                step_started_at[step_id] = time.perf_counter()
                            elif custom_step.get("duration_ms") is None and step_id in step_started_at:
                                custom_step = {
                                    **custom_step,
                                    "duration_ms": int((time.perf_counter() - step_started_at[step_id]) * 1000),
                                }
                            _upsert_trace(custom_step)
                            yield f"data: {json.dumps({'type': 'trace', 'content': custom_step})}\n\n"
                    elif name == "gitdecode_sources":
                        custom_sources = event.get("data")
                        if isinstance(custom_sources, list):
                            final_sources = custom_sources
                            yield f"data: {json.dumps({'type': 'sources', 'content': final_sources})}\n\n"

                elif kind == "on_chat_model_stream":
                    if "final_answer" in event.get("tags", []):
                        chunk = event["data"].get("chunk")
                        if chunk and hasattr(chunk, "content"):
                            visible = _extract_visible_text(chunk.content)
                            if visible:
                                saw_stream_chunks = True
                                clean_chunk = think_filter.feed(visible)
                                if clean_chunk:
                                    if not streamed_tokens:
                                        # Mark any still-active synthesis step nicely once tokens start flowing
                                        for existing in list(trace_steps):
                                            if existing.get("id") == "synthesis" and existing.get("status") == "active":
                                                updated = {
                                                    **existing,
                                                    "summary": "Streaming cited response…",
                                                }
                                                _upsert_trace(updated)
                                                yield f"data: {json.dumps({'type': 'trace', 'content': updated})}\n\n"
                                    streamed_tokens = True
                                    yield f"data: {json.dumps({'type': 'token', 'content': clean_chunk})}\n\n"
                                    final_response_text += clean_chunk
                
                elif kind == "on_chain_start":
                    if name == "supervisor":
                        step_started_at["supervisor"] = time.perf_counter()
                        yield f"data: {json.dumps({'type': 'thought', 'content': 'Loading context...'})}\n\n"
                    elif name in ["QA", "VISUALIZE", "IMPACT", "GUARDRAIL", "REPO_SUMMARY"]:
                        step_started_at["engine"] = time.perf_counter()
                
                elif kind == "on_chain_end":
                    if name == "supervisor":
                        output = event["data"].get("output", {})
                        decision = output.get("routing_decision", "Unknown") if isinstance(output, dict) else "Unknown"
                        reason = output.get("routing_reason", "") if isinstance(output, dict) else ""
                        routed_decision = decision
                        dur_ms = int((time.perf_counter() - step_started_at.get("supervisor", time.perf_counter())) * 1000)
                        supervisor_done = {
                            "id": "supervisor",
                            "title": "Intent routing",
                            "summary": f"Routed to {decision} agent",
                            "status": "complete",
                            "duration_ms": dur_ms,
                            "details": [
                                f"Selected agent: {decision}",
                                *([f"Reason: {reason}"] if reason else []),
                            ],
                            "substeps": (
                                [{"title": "Why this agent", "summary": reason, "details": []}]
                                if reason
                                else []
                            ),
                        }
                        _upsert_trace(supervisor_done)
                        yield f"data: {json.dumps({'type': 'trace', 'content': supervisor_done})}\n\n"
                        yield f"data: {json.dumps({'type': 'thought', 'content': f'Classified intent. Routing to {decision} engine...'})}\n\n"
                    elif name in ["QA", "VISUALIZE", "IMPACT", "GUARDRAIL", "REPO_SUMMARY"]:
                        dur_ms = int((time.perf_counter() - step_started_at.get("engine", time.perf_counter())) * 1000)
                        output = event["data"].get("output", {})
                        substeps: list[dict[str, Any]] = []
                        
                        if isinstance(output, dict) and "messages" in output and len(output["messages"]) > 0:
                            last_msg = output["messages"][-1]
                            
                            # Extract Sources & Node Substeps
                            if hasattr(last_msg, "additional_kwargs"):
                                if "sources" in last_msg.additional_kwargs and not final_sources:
                                    final_sources = last_msg.additional_kwargs["sources"]
                                    yield f"data: {json.dumps({'type': 'sources', 'content': final_sources})}\n\n"
                                if "trace_steps" in last_msg.additional_kwargs:
                                    substeps = last_msg.additional_kwargs["trace_steps"]
                                
                            # If we didn't stream tokens (e.g. SDK Context Caching fallback), extract final text
                            if not saw_stream_chunks:
                                raw_content = last_msg.content if hasattr(last_msg, "content") else last_msg
                                final_response_text = _strip_leading_think_blocks(_extract_visible_text(raw_content))

                        # Complete any active real-time sub-steps cleanly
                        for idx, existing in enumerate(trace_steps):
                            if existing.get("status") == "active":
                                eid = str(existing.get("id", ""))
                                edur = int((time.perf_counter() - step_started_at.get(eid, step_started_at.get("engine", time.perf_counter()))) * 1000)
                                completed_step = {
                                    **existing,
                                    "status": "complete",
                                    "duration_ms": existing.get("duration_ms") or edur,
                                    "summary": (
                                        f"Completed in {edur / 1000:.1f}s"
                                        if eid == "synthesis"
                                        else existing.get("summary", "Done")
                                    ),
                                }
                                trace_steps[idx] = completed_step
                                yield f"data: {json.dumps({'type': 'trace', 'content': completed_step})}\n\n"

                        # Only append coarse fallback step if node didn't emit granular custom trace steps
                        has_granular = any(s.get("id") not in ("supervisor", "engine") for s in trace_steps)
                        if not has_granular:
                            engine_done = {
                                "id": "engine",
                                "title": f"{name} agent",
                                "summary": f"Completed in {dur_ms / 1000:.1f}s" + (f" · {len(final_sources)} source(s)" if final_sources else ""),
                                "status": "complete",
                                "duration_ms": dur_ms,
                                "details": [f"Engine: {name}", f"Referenced sources: {len(final_sources)}"],
                                "substeps": substeps,
                            }
                            _upsert_trace(engine_done)
                            yield f"data: {json.dumps({'type': 'trace', 'content': engine_done})}\n\n"
                        yield f"data: {json.dumps({'type': 'thought', 'content': f'Generated insights from {name} engine.'})}\n\n"
            if saw_stream_chunks:
                tail = think_filter.finish()
                if tail:
                    streamed_tokens = True
                    yield f"data: {json.dumps({'type': 'token', 'content': tail})}\n\n"
                    final_response_text += tail
        except Exception as e:
            logger.exception("Agent pipeline failed: %s", str(e))
            final_response_text = "I encountered an error processing your request. Please try again."

        yield f"data: {json.dumps({'type': 'thought', 'content': 'Finalizing answer...'})}\n\n"

        # Persist assistant msg (trace is persisted only when the optional column exists)
        assistant_msg = await pg.insert_chat_message(
            user_id=user.id,
            repo_id=str(request.repo_id),
            session_id=session_id,
            role="assistant",
            content=final_response_text,
            sources=final_sources,
            trace=trace_steps,
        )

        yield f"data: {json.dumps({'type': 'message_id', 'content': assistant_msg['id'], 'session_id': session_id})}\n\n"

        # Only send full_text if we didn't stream (the frontend simulates typing for full_text)
        if not streamed_tokens:
            yield f"data: {json.dumps({'type': 'full_text', 'content': final_response_text})}\n\n"
        
        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get(
    "/history",
    response_model=ChatHistoryResponse,
    summary="Get chat history",
    description="Retrieve the full message history for a chat session.",
)
async def get_history(
    session_id: UUID = Query(..., description="The chat session UUID"),
    repo_id: UUID = Query(..., description="The repository UUID"),
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> ChatHistoryResponse:
    """Get full chat history for a session."""
    messages = await pg.get_chat_history(
        session_id=str(session_id),
        user_id=user.id,
    )
    assistant_ids = [
        str(m["id"]) for m in messages if m.get("role") == "assistant" and m.get("id")
    ]
    feedback_map = await pg.get_user_feedback_map(user.id, assistant_ids)

    return ChatHistoryResponse(
        session_id=session_id,
        repo_id=repo_id,
        messages=[
            ChatMessageResponse(
                message_id=msg["id"],
                session_id=msg["session_id"],
                role=msg["role"],
                content=(
                    _strip_leading_think_blocks(msg["content"])
                    if msg["role"] == "assistant"
                    else msg["content"]
                ),
                created_at=msg["created_at"],
                sources=msg.get("sources", []),
                trace=msg.get("trace") or [],
                feedback=feedback_map.get(str(msg["id"])),
            )
            for msg in messages
        ],
    )

@router.delete(
    "/message/{message_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a chat message",
)
async def delete_message(
    message_id: UUID,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> None:
    await pg.delete_chat_message(str(message_id), user.id)


@router.get(
    "/sessions",
    summary="List chat sessions",
    description="List all chat sessions for a specific repository.",
)
async def list_sessions(
    repo_id: UUID = Query(..., description="The repository UUID"),
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> list[dict]:
    """List all chat sessions for a repository."""
    sessions = await pg.get_user_sessions(
        user_id=user.id,
        repo_id=str(repo_id),
    )
    return sessions

@router.post(
    "/feedback",
    status_code=status.HTTP_201_CREATED,
    summary="Submit feedback",
    description="Submit user feedback (thumbs up/down, etc) for a specific chat message.",
)
async def submit_feedback(
    request: ChatFeedbackRequest,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict:
    """Submit user feedback for an AI response."""
    await pg.insert_chat_feedback(
        user_id=user.id,
        message_id=str(request.message_id),
        feedback_type=request.feedback_type,
    )
    return {"status": "success"}

@router.get(
    "/rate-limit-status",
    summary="Get rate limit status",
    description="Get the remaining messages for the user on the default model.",
)
async def get_rate_limit_status(
    repo_id: UUID = Query(..., description="The repository UUID"),
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> dict:
    plan = await get_user_plan(pg, user.id)
    limits = get_plan_limits(plan)
    
    status_dict = await pg.get_rate_limit_status(
        user_id=user.id,
        repo_id=str(repo_id),
        daily_limit=limits["daily_msg_limit"],
        monthly_limit=limits["monthly_msg_limit"],
    )
    status_dict["plan"] = plan
    status_dict["is_developer"] = plan == "pro"  # Keep 'is_developer' key for frontend compatibility or add 'is_pro'
    status_dict["is_pro"] = plan == "pro"
    return status_dict

@router.delete(
    "/session/{session_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a chat session",
    description="Deletes all messages associated with a given chat session.",
)
async def delete_session(
    session_id: UUID,
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> None:
    """Delete all messages for a specific session."""
    await pg.delete_chat_session(
        session_id=str(session_id),
        user_id=user.id,
    )


@router.get(
    "/activity",
    summary="Get user activity logs",
    description="Retrieve all user activity timestamps (chat messages & repo syncs) for real-time activity heatmap.",
)
async def get_user_activity(
    user: AuthenticatedUser = Depends(require_auth),
    pg: SupabasePGClient = Depends(get_pg),
) -> list[dict]:
    """Get all user activity timestamps."""
    return await pg.get_user_activity_timestamps(user_id=user.id)

