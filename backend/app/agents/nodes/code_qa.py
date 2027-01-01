import logging
import asyncio
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Dict, Any
from langchain_core.messages import AIMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from google import genai
from google.genai import types

from ..state import AgentState
from ..prompts import CODE_QA_PROMPT
from ..trace_utils import emit_trace, emit_sources
from app.api.dependencies import get_pg
from app.services.ast_router import ASTRouter
from app.services.context_caching import ContextCacheManager

from app.services.llm_factory import resolve_llm_from_state

logger = logging.getLogger(__name__)

_IST = timezone(timedelta(hours=5, minutes=30))


def _extract_visible_text(content: Any) -> str:
    """Extract clean user-visible Markdown from LangChain str or list-of-blocks content."""
    if content is None:
        return ""
    if isinstance(content, str):
        text = content
    elif isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict):
                if block.get("thought") is True:
                    continue
                if block.get("type") in ("thinking", "thought", "reasoning"):
                    continue
                block_text = block.get("text")
                if isinstance(block_text, str):
                    parts.append(block_text)
        text = "".join(parts)
    else:
        text = str(content)

    # Strip any leaked leading <think>/<thinking>/<thought>/<reasoning> blocks
    text = re.sub(
        r"^\s*<(think|thinking|thought|reasoning)>.*?</\1>\s*",
        "",
        text,
        flags=re.DOTALL | re.IGNORECASE,
    )
    return text.strip()


def _clean_commit_explanation(content: Any) -> str:
    """Return clean explanation Markdown without raw content-block dicts or duplicated commit headers."""
    text = _extract_visible_text(content)
    if not text:
        return ""

    # Deterministically strip a duplicated leading "### Latest Synced Commit ..." block
    # when the model repeats the DB header right before the actual breakdown heading.
    if re.match(r"^#{1,4}\s*Latest Synced Commit\b", text, flags=re.IGNORECASE):
        match = re.search(r"\n(?=#{1,4}\s+)", text)
        if match:
            text = text[match.start():].strip()

    # Strip a leading horizontal rule left over after trimming
    text = re.sub(r"^\s*---+\s*", "", text).strip()
    return text


def _format_ist(iso_value: str | None) -> str:
    """Convert an ISO-8601 timestamp string to human-readable IST."""
    if not iso_value:
        return "N/A"
    raw = str(iso_value).strip()
    try:
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(_IST).strftime("%d %b %Y, %I:%M %p IST")
    except ValueError:
        return raw


def _build_commit_metadata_response(
    repo_info: Dict[str, Any],
) -> tuple[str, list[dict[str, str]], list[str]]:
    """Build the exact DB-only commit summary Markdown, expandable source items, and active changed paths."""
    commit_sha = repo_info.get("last_synced_commit")
    commit_msg = repo_info.get("last_synced_commit_msg")
    synced_at = repo_info.get("last_synced_at")
    changed_files = repo_info.get("last_commit_changed_files") or []
    commit_meta = repo_info.get("last_commit_meta") or {}

    added = commit_meta.get("added") or []
    modified = commit_meta.get("modified") or []
    deleted = commit_meta.get("deleted") or []
    author_name = commit_meta.get("author_name") or commit_meta.get("author_login")
    committed_at = commit_meta.get("committed_at")
    branch_name = commit_meta.get("branch") or repo_info.get("branch") or "main"
    is_initial = bool(commit_meta.get("initial_snapshot"))

    committed_at_ist = _format_ist(committed_at) if committed_at else None
    synced_at_ist = _format_ist(synced_at) if synced_at else None

    commit_sources: list[dict[str, str]] = []
    active_changed_paths: list[str] = []
    seen_source_paths: set[str] = set()

    def _add_commit_source(path: str, status: str) -> None:
        clean = str(path).strip()
        if clean and clean not in seen_source_paths:
            seen_source_paths.add(clean)
            commit_sources.append({"file_path": clean, "node_type": status})
            if status != "deleted":
                active_changed_paths.append(clean)

    for p in added:
        _add_commit_source(p, "added")
    for p in modified:
        _add_commit_source(p, "modified")
    for p in deleted:
        _add_commit_source(p, "deleted")
    if not commit_sources and not is_initial:
        for cf in changed_files:
            _add_commit_source(cf, "changed")

    lines = [
        "### Latest Synced Commit",
        "",
        f"- **SHA:** `{commit_sha}`" if commit_sha else "- **SHA:** N/A",
        f"- **Branch:** `{branch_name}`",
        f"- **Message:** {commit_msg or 'N/A'}",
    ]
    if author_name:
        lines.append(f"- **Author:** {author_name}")
    if committed_at_ist:
        lines.append(f"- **Committed At:** {committed_at_ist}")
    if synced_at_ist:
        lines.append(f"- **Last Synced At:** {synced_at_ist}")

    if added or modified or deleted:
        summary_parts = []
        if added:
            summary_parts.append(f"{len(added)} added")
        if modified:
            summary_parts.append(f"{len(modified)} modified")
        if deleted:
            summary_parts.append(f"{len(deleted)} deleted")
        lines.append(f"- **Changes:** {' · '.join(summary_parts)}")
    elif is_initial:
        lines.append("")
        lines.append("_This commit was captured as the initial full repository snapshot. Subsequent commits will show exact added, modified, and deleted files._")
    elif commit_sources:
        lines.append(f"- **Changed Files:** {len(commit_sources)}")

    return "\n".join(lines), commit_sources, active_changed_paths

async def code_qa_node(state: AgentState) -> Dict[str, Any]:
    """
    Agent node that handles standard code QA using Vectorless RAG (AST Router)
    and Gemini Context Caching if available.
    """
    pg_client = get_pg()
    llm = resolve_llm_from_state(state)
    provider = (state.get("llm_config") or {}).get("provider", "google")
    
    user_query = state.get("user_query", "")
    if not user_query and state.get("messages"):
        user_query = state["messages"][-1].content
        if hasattr(user_query, "content"):
            user_query = user_query.content # ensure string

    repo_id = state["repo_id"]
    user_id = state["user_id"]

    # 1. Fetch JSON dependency graph
    await emit_trace(
        "graph_load",
        "Loading AST dependency graph",
        "Fetching indexed nodes and edges from workspace…",
        status="active",
    )
    graph = await pg_client.get_repo_graph(repo_id, user_id)
    if not graph or not graph.get("graph_data"):
        await emit_trace("graph_load", "Loading AST dependency graph", "Graph not available", status="complete")
        return {"messages": [AIMessage(content="Could not retrieve the codebase graph structure. Please ensure the repository is fully synced.")]}

    graph_data = graph["graph_data"]

    # 2. Extract target files and symbols
    router = ASTRouter(llm=llm)
    all_files = [node["id"] for node in graph_data.get("nodes", []) if node.get("type") == "file"]
    edge_count = len(graph_data.get("edges", []))
    await emit_trace(
        "graph_load",
        "Loaded AST dependency graph",
        f"{len(all_files)} file node(s) · {edge_count} relationship edge(s)",
        status="complete",
    )

    # Detect if user is asking about commits / recent changes
    query_lower = user_query.lower()
    commit_keywords = [
        "commit",
        "commits",
        "changed",
        "changes",
        "latest commit",
        "last commit",
        "recent changes",
        "what changed",
        "modified file",
        "deleted file",
        "added file",
    ]
    is_commit_query = any(kw in query_lower for kw in commit_keywords)

    # Pure commit-metadata questions (e.g. "tell me the latest commit") can be answered
    # directly from DB without burning LLM tokens on full repository source files.
    pure_commit_meta_phrases = (
        "latest commit",
        "last commit",
        "recent commit",
        "commit sha",
        "commit hash",
        "commit message",
        "which commit",
    )
    wants_code_diff = any(
        kw in query_lower
        for kw in (
            "explain",
            "describe",
            "summarize",
            "summarise",
            "analyze",
            "analyse",
            "breakdown",
            "walk through",
            "walkthrough",
            "in detail",
            "what changed",
            "what did it do",
            "what does it do",
            "show diff",
            "the diff",
            "diff of",
            "code change",
            "code changes",
        )
    )
    is_pure_commit_meta_query = any(p in query_lower for p in pure_commit_meta_phrases) and not wants_code_diff
    is_commit_explain_query = is_commit_query and wants_code_diff

    repo_info = await pg_client.get_repo(repo_id, user_id) if is_commit_query else None
    commit_info_str = ""
    db_commit_md = ""
    commit_sources: list[dict[str, str]] = []
    active_changed_paths: list[str] = []

    if is_commit_query and repo_info:
        commit_sha = repo_info.get("last_synced_commit")
        commit_msg = repo_info.get("last_synced_commit_msg")
        synced_at = repo_info.get("last_synced_at")
        changed_files = repo_info.get("last_commit_changed_files") or []
        commit_meta = repo_info.get("last_commit_meta") or {}
        has_commit_data = bool(commit_sha or commit_msg or commit_meta)

        if has_commit_data:
            db_commit_md, commit_sources, active_changed_paths = _build_commit_metadata_response(repo_info)

        if is_pure_commit_meta_query:
            await emit_trace(
                "commit_lookup",
                "Loaded latest commit from database",
                f"Commit {commit_sha[:7]}" if commit_sha else "No commit metadata recorded yet",
                status="complete",
            )
            if not has_commit_data:
                return {
                    "messages": [
                        AIMessage(
                            content="No synced commit metadata is recorded in the database for this repository yet. Please trigger a re-sync and try again.",
                            additional_kwargs={"sources": [], "trace_steps": []},
                        )
                    ]
                }

            branch_name = commit_meta.get("branch") or repo_info.get("branch") or "main"
            if commit_sources:
                await emit_sources(commit_sources)

            return {
                "messages": [
                    AIMessage(
                        content=db_commit_md,
                        additional_kwargs={
                            "sources": commit_sources,
                            "trace_steps": [
                                {
                                    "title": "Read commit metadata from database",
                                    "summary": f"Returned commit {commit_sha[:7]} without calling the LLM" if commit_sha else "Returned stored repo commit metadata",
                                    "details": [f"Branch: {branch_name}", f"Changed files tracked: {len(commit_sources)}"],
                                }
                            ],
                        },
                    )
                ]
            }

        if commit_sha or commit_msg or changed_files or commit_meta:
            added = commit_meta.get("added") or []
            modified = commit_meta.get("modified") or []
            deleted = commit_meta.get("deleted") or []
            author_name = commit_meta.get("author_name") or commit_meta.get("author_login")
            committed_at = commit_meta.get("committed_at")

            commit_info_parts = [
                "=== LATEST SYNCED COMMIT METADATA (FROM DATABASE) ===",
                f"Commit SHA: {commit_sha or 'N/A'}",
                f"Commit Message: {commit_msg or 'N/A'}",
                *([f"Author: {author_name}"] if author_name else []),
                *([f"Committed At: {_format_ist(committed_at)}"] if committed_at else []),
                f"Last Synced At: {_format_ist(synced_at) if synced_at else 'N/A'}",
            ]
            if added or modified or deleted:
                if added:
                    commit_info_parts.append(f"Added ({len(added)}): " + ", ".join(added[:30]) + (f" ... (+{len(added) - 30} more)" if len(added) > 30 else ""))
                if modified:
                    commit_info_parts.append(f"Modified ({len(modified)}): " + ", ".join(modified[:30]) + (f" ... (+{len(modified) - 30} more)" if len(modified) > 30 else ""))
                if deleted:
                    commit_info_parts.append(f"Deleted ({len(deleted)}): " + ", ".join(deleted[:30]) + (f" ... (+{len(deleted) - 30} more)" if len(deleted) > 30 else ""))
            else:
                display_changed = changed_files[:30]
                commit_info_parts.append(f"Files Changed in Latest Commit ({len(changed_files)} files):")
                for cf in display_changed:
                    commit_info_parts.append(f"  - {cf}")
                if len(changed_files) > 30:
                    commit_info_parts.append(f"  - ... (+{len(changed_files) - 30} more files)")

            if is_commit_explain_query and db_commit_md:
                commit_info_parts.append(
                    "\nINSTRUCTION: The exact commit metadata header (SHA, branch, message, author, timestamps, "
                    "and changed-file counts) is ALREADY displayed above your answer. Do NOT repeat that header "
                    "or list all filenames again. Start directly with '### Explanation of Changes' and explain "
                    "the role and key changes of the retrieved added/modified files strictly from the provided "
                    "context (note if only a subset of files was loaded due to size limits). For any deleted file, "
                    "briefly state it was removed without inventing its previous code."
                )
            else:
                commit_info_parts.append(
                    "\nINSTRUCTION: Answer the user's question about the latest synced commit strictly from the "
                    "database metadata above and the retrieved contents of active files. For any deleted file, "
                    "state that it was removed in this commit without inventing its previous code."
                )
            commit_info_str = "\n".join(commit_info_parts) + "\n\n"

    logger.info("AST Router analyzing user query: '%s'", user_query)
    await emit_trace(
        "ast_route",
        "Selecting relevant entry files",
        f"Matching your question across {len(all_files)} indexed files…",
        status="active",
    )
    routing_res = await router.route_query(user_query, graph_data, all_files)
    target_files = routing_res.get("files", [])

    # For commit explanation queries, prioritize the commit's active changed files (capped at 10)
    # so the explanation focuses on what actually changed without exceeding input-token limits.
    if is_commit_explain_query and active_changed_paths:
        matched_changed: list[str] = []
        for cf in active_changed_paths[:10]:
            for f in all_files:
                if f == cf or f.endswith("/" + cf) or f.split("/")[-1] == cf.split("/")[-1]:
                    if f not in matched_changed:
                        matched_changed.append(f)
                        break
        for f in target_files:
            if f not in matched_changed and len(matched_changed) < 12:
                matched_changed.append(f)
        target_files = matched_changed
    elif is_commit_query and repo_info and repo_info.get("last_commit_changed_files"):
        raw_changed = repo_info["last_commit_changed_files"]
        # Initial legacy snapshots stored every repo file here — only auto-include small diffs.
        if len(raw_changed) <= 15:
            for cf in raw_changed[:10]:
                for f in all_files:
                    if f == cf or f.endswith("/" + cf) or f.split("/")[-1] == cf.split("/")[-1]:
                        if f not in target_files:
                            target_files.append(f)
                            break

    logger.info("AST Router identified entry files: %s", target_files)

    if not target_files:
        # Fallback: if no target files found, try passing top-level files
        target_files = all_files[:5]

    await emit_trace(
        "ast_route",
        "Selected primary entry files",
        f"{len(target_files)} primary file(s) matched",
        status="complete",
        details=[f"Primary: {f}" for f in target_files[:15]],
    )

    # 3. Walk dependency graph
    await emit_trace(
        "graph_walk",
        "Traversing dependency graph",
        "Walking 2-hop IMPORTS / CALLS neighborhoods…",
        status="active",
    )
    depth_1, depth_2 = router.walk_graph(target_files, graph_data, max_depth=2)
    logger.info("AST Walk results: %d full-text files (depth-1), %d signature-only files (depth-2)", len(depth_1), len(depth_2))
    neighbors_sorted = sorted(depth_1 - set(target_files))
    await emit_trace(
        "graph_walk",
        "Dependency graph walk complete",
        f"{len(depth_1)} full-text (depth 0–1) · {len(depth_2)} signature-only (depth 2)",
        status="complete",
        details=[
            *(f"Neighbor: {f}" for f in neighbors_sorted[:12]),
            *([f"… and {len(neighbors_sorted) - 12} more neighbors"] if len(neighbors_sorted) > 12 else []),
        ],
    )

    # 4. Fetch contents for all mapped files from Supabase
    all_mapped_paths = list(depth_1.union(depth_2))
    await emit_trace(
        "context_fetch",
        "Fetching source files",
        f"Loading {len(all_mapped_paths)} mapped file(s) from index…",
        status="active",
    )
    files_list = await pg_client.get_repo_files(repo_id, user_id, all_mapped_paths)
    file_contents_map = {f["file_path"]: f for f in files_list}
    total_kb = sum(len((f.get("content") or "")) for f in files_list) // 1024
    await emit_trace(
        "context_fetch",
        "Loaded source context",
        f"{len(files_list)} file(s) loaded ({total_kb} KB)",
        status="complete",
        details=[f"Loaded: {f}" for f in sorted(file_contents_map.keys())[:12]],
    )
    use_commit_sources = is_commit_explain_query and bool(commit_sources)
    if use_commit_sources:
        await emit_sources(commit_sources)
    else:
        await emit_sources([{"file_path": f} for f in sorted(depth_1)])

    # 5. Build dynamic context (contains full content for depth-1, outlines for depth-2)
    dynamic_context = router.build_hybrid_context(depth_1, depth_2, file_contents_map, graph_data)

    # 6. Check/get Gemini Context Cache (Only for Google provider)
    cache_name = None
    cache_model = "gemini-3.5-flash-lite"
    if provider == "google":
        req_model = (state.get("llm_config") or {}).get("model", "gemini-3.5-flash-lite")
        cache_model = req_model if req_model in ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] else "gemini-3.5-flash-lite"
        cache_mgr = ContextCacheManager(pg_client)
        cache_name = await cache_mgr.get_or_create_cache(repo_id, user_id, cache_model)
    
    if cache_name:
        logger.info("Cache hit! Querying model using cache name: %s (model: %s)", cache_name, cache_model)
        try:
            # Initialize Client
            api_key = os.environ.get("GOOGLE_API_KEY")
            client = genai.Client(api_key=api_key)
            
            import re
            # Only keep human questions (no AI responses — they poison the context)
            recent_messages = state.get("messages", [])[:-1][-8:]
            history_text = ""
            for m in recent_messages:
                if m.type == "human":
                    history_text += f"User: {m.content}\n"

            target_files_str = "\n".join(f"- {f}" for f in target_files)

            # The cache already contains the ENTIRE codebase.
            # We send ZERO file content in the prompt — just the focus directive and question.
            prompt = (
                f"{CODE_QA_PROMPT}\n\n"
                f"{commit_info_str}"
                f"PRIMARY FILES (start your answer here):\n{target_files_str}\n\n"
                f"FOCUS DIRECTIVE:\n"
                f"1. Ground your answer primarily in the PRIMARY FILES listed above.\n"
                f"2. If the question asks about impact, dependencies, callers, or 'what breaks if I change X' — "
                f"look up and reference any other files in the cached codebase that import or call these files. "
                f"Listing those dependents IS the correct answer for such questions.\n"
                f"3. Do NOT volunteer unrelated files or summarize the whole codebase unless asked.\n"
                f"4. Explain what is happening clearly and proportionally to the file size and question "
                f"(role/purpose, execution or data flow, key functions/classes/routes, inputs/outputs, and edge cases).\n"
                f"5. Cite exact file paths and symbol names for every technical claim (only state line numbers if explicitly present).\n\n"
                f"Recent conversation (for context only):\n{history_text}\n"
                f"User Question: {user_query}\n\n"
                f"OUTPUT RULE: Start directly with your clean, well-structured Markdown answer. Do NOT output <think>, <thinking>, or internal reasoning."
            )
            
            # Run the synchronous API call in an async thread to prevent blocking
            def call_gemini():
                return client.models.generate_content(
                    model=cache_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        cached_content=cache_name
                    )
                )
                
            await emit_trace(
                "synthesis",
                "Drafting cited answer",
                f"Querying warm Gemini context cache ({cache_model})…",
                status="active",
            )
            response = await asyncio.to_thread(call_gemini)
            response_text = _extract_visible_text(response.text)
            if is_commit_explain_query and db_commit_md:
                explanation_text = _clean_commit_explanation(response_text)
                response_text = f"{db_commit_md}\n\n---\n\n{explanation_text}" if explanation_text else db_commit_md
            sources_list = commit_sources if use_commit_sources else [{"file_path": f} for f in list(depth_1)]
            trace_steps = [
                {
                    "title": "AST Router selected target files",
                    "summary": f"{len(target_files)} primary file(s), {len(depth_1)} depth-1, {len(depth_2)} depth-2 neighbors",
                    "details": [*(f"Primary: {f}" for f in target_files[:15])],
                },
                {
                    "title": "Context cache hit",
                    "summary": f"Queried Gemini cache ({cache_model}) with full repository context",
                    "details": [f"Cache: {cache_name}"],
                },
            ]
            return {
                "messages": [
                    AIMessage(
                        content=response_text,
                        additional_kwargs={"sources": sources_list, "trace_steps": trace_steps},
                    )
                ]
            }
        except Exception as e:
            logger.exception("Failed to query Gemini using Context Cache, falling back to full context payload: %s", str(e))

    # Fallback/Default path (non-Google provider, no cache or cache call failed)
    logger.info("Caching not used. Running standard full context query.")
    
    # Respect model context window safely (handle llm_config=None)
    # Cap Google fallback payloads to ~240K chars (~60K tokens) so a single turn cannot
    # immediately blow past Gemini Free Tier's 250K input-tokens/minute quota.
    context_window = (state.get("llm_config") or {}).get("context_window", 1_000_000)
    max_chars = int(context_window * 3)  # Approx 1 token = 4 chars, reserving ~25% for safety
    if provider == "google":
        max_chars = min(max_chars, 240_000)

    # Separate the user's exact target files from their graph neighbors
    # so the model has a clear hierarchy and doesn't treat neighbors as primary.
    target_files_set = set(target_files)
    neighbor_files = depth_1 - target_files_set

    primary_context_parts = ["=== PRIMARY FILES (These are what the user asked about — answer primarily from these) ==="]
    for fp in sorted(target_files_set):
        fi = file_contents_map.get(fp)
        if fi:
            primary_context_parts.append(
                f"--- FILE: {fp} ---\n{fi.get('content', '')}\n"
            )

    supporting_context_parts = [
        "=== SUPPORTING CONTEXT (Files that import, call, or are called by the primary files) ===",
        "Use these to answer questions about dependencies, callers, impact, or cross-file behaviour.",
    ]
    for fp in sorted(neighbor_files):
        fi = file_contents_map.get(fp)
        if fi:
            supporting_context_parts.append(
                f"--- FILE: {fp} ---\n{fi.get('content', '')}\n"
            )

    primary_context = "\n".join(primary_context_parts)
    supporting_context = "\n".join(supporting_context_parts)

    if len(primary_context) + len(supporting_context) > max_chars:
        logger.warning(
            "Context exceeds model limits (%d chars > %d chars). Truncating supporting context first.",
            len(primary_context) + len(supporting_context),
            max_chars,
        )
        remaining_for_supporting = max(0, max_chars - len(primary_context) - 200)
        if remaining_for_supporting == 0:
            supporting_context = "[SUPPORTING CONTEXT OMITTED TO FIT MODEL LIMITS]"
            primary_context = primary_context[:max(0, max_chars - 200)] + "\n\n[CONTEXT TRUNCATED TO FIT MODEL LIMITS]"
        else:
            supporting_context = supporting_context[:remaining_for_supporting] + "\n\n[SUPPORTING CONTEXT TRUNCATED TO FIT MODEL LIMITS]"

    target_files_str = "\n".join(f"- {f}" for f in target_files)
    output_rule = (
        "OUTPUT RULE: The exact '### Latest Synced Commit' metadata header is ALREADY shown above your answer — "
        "do NOT repeat the SHA, branch, message, author, timestamps, or change counts. "
        "Start directly with '### Explanation of Changes'. "
        "Format cleanly and interactively with Markdown: group changes with concise subheadings or a compact summary table, "
        "wrap EVERY file path and symbol name in inline backticks (so the UI makes them clickable), "
        "use plain Unicode arrows (→) for flows, and briefly note how the changed components connect. "
        "Do NOT output <think>, <thinking>, or internal reasoning."
        if (is_commit_explain_query and db_commit_md)
        else "OUTPUT RULE: Start directly with your clean, well-structured Markdown answer. Do NOT output <think>, <thinking>, or internal reasoning."
    )
    messages = [
        SystemMessage(content=CODE_QA_PROMPT),
        *state.get("messages", []),
        SystemMessage(content=(
            f"{commit_info_str}"
            f"PRIMARY FILES (user's question is about these):\n{target_files_str}\n\n"
            f"FOCUS DIRECTIVE:\n"
            f"1. Ground your answer primarily in the PRIMARY FILES section below.\n"
            f"2. For questions about impact, 'what breaks if I change X', callers, or dependents — "
            f"you MUST reference the SUPPORTING CONTEXT files that import or call the primary files. "
            f"Naming those files and their usage IS the correct answer.\n"
            f"3. Do NOT summarize or explain unrelated files from SUPPORTING CONTEXT unless the user asked about them specifically.\n"
            f"4. Explain what is happening clearly and proportionally to the file size and question "
            f"(role/purpose, execution or data flow, key functions/classes/routes, inputs/outputs, and edge cases).\n"
            f"5. Cite exact file paths and symbol names for every technical claim (only state line numbers if explicitly present).\n\n"
            f"{primary_context}\n\n"
            f"{supporting_context}\n\n"
            f"{output_rule}"
        )),
    ]
    await emit_trace(
        "synthesis",
        "Drafting cited answer",
        f"Synthesizing explanation grounded in {len(target_files)} primary file(s)…",
        status="active",
    )
    try:
        # For commit-explanation queries we must prepend the exact DB metadata block to the final
        # message, so skip the "final_answer" streaming tag (otherwise chat.py would stream only
        # the LLM body and drop the DB header).
        invoke_config = {} if (is_commit_explain_query and db_commit_md) else {"tags": ["final_answer"]}
        response = await llm.ainvoke(messages, config=invoke_config)
        if is_commit_explain_query and db_commit_md:
            explanation_text = _clean_commit_explanation(response.content)
            combined_content = f"{db_commit_md}\n\n---\n\n{explanation_text}" if explanation_text else db_commit_md
            response = AIMessage(content=combined_content)
        elif not isinstance(response.content, str):
            response = AIMessage(content=_extract_visible_text(response.content))
    except Exception as e:
        logger.exception("Error in code_qa_node LLM invocation: %s", e)
        err_text = str(e)
        if "429" in err_text or "RESOURCE_EXHAUSTED" in err_text:
            friendly_msg = (
                "The AI model hit its rate limit (too many input tokens per minute on the current plan). "
                "Please wait about 30–60 seconds and retry, or switch to another model."
            )
        else:
            friendly_msg = (
                "Something went wrong while generating the answer. Please try again in a moment."
            )
        if is_commit_explain_query and db_commit_md:
            response = AIMessage(content=f"{db_commit_md}\n\n---\n\n_{friendly_msg}_")
        else:
            response = AIMessage(content=friendly_msg)
        
    sources_list = commit_sources if use_commit_sources else [{"file_path": f} for f in list(depth_1)]
    trace_steps = [
        {
            "title": "AST Router selected target files",
            "summary": f"{len(target_files)} primary file(s) identified",
            "details": [*(f"Primary: {f}" for f in target_files[:15])],
        },
        {
            "title": "Dependency graph walk",
            "summary": f"Loaded {len(depth_1)} full-text file(s) (depth 0–1) and mapped {len(depth_2)} depth-2 neighbor(s)",
            "details": [
                *(f"Neighbor: {f}" for f in sorted(neighbor_files)[:12]),
                *([f"... and {len(neighbor_files) - 12} more neighbors"] if len(neighbor_files) > 12 else []),
            ],
        },
    ]
    if hasattr(response, "additional_kwargs"):
        response.additional_kwargs["sources"] = sources_list
        response.additional_kwargs["trace_steps"] = trace_steps
    return {"messages": [response]}
