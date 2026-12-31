import asyncio
import json
import logging
import os
import re
from typing import Dict, Any, List
from google import genai
from google.genai import types
from langchain_core.messages import AIMessage, SystemMessage
from ..state import AgentState
from ..prompts import REPO_SUMMARY_PROMPT
from ..trace_utils import emit_trace, emit_sources
from app.api.dependencies import get_pg
from app.services.context_caching import ContextCacheManager
from app.services.llm_factory import resolve_llm_from_state

logger = logging.getLogger(__name__)

# Key documentation and configuration manifest filenames to look for
DOC_AND_CONFIG_PATTERNS = [
    "readme.md", "readme", "readme.txt", "readme.rst",
    "package.json", "pyproject.toml", "cargo.toml", "go.mod",
    "docker-compose.yml", "docker-compose.yaml", "makefile", "pom.xml", "build.gradle",
    "requirements.txt", "dockerfile",
]

CORE_PATH_HINTS = (
    "/api/", "/routes/", "/router", "/agents/", "/services/", "/db/",
    "/core/", "/models/", "/schemas/", "/workers/", "/controllers/",
    "main.", "app.", "index.", "server.", "graph.", "config.", "cli.",
)

# Common English words that shouldn't accidentally trigger folder scoping on short names
_IGNORED_SCOPE_WORDS = {
    "the", "and", "for", "from", "with", "that", "this", "what", "each",
    "file", "files", "code", "repo", "all", "how", "why", "are", "was",
    "explain", "summary", "summarize", "overview", "show", "tell", "about",
    "every", "inside", "under", "list", "give",
}


def _detect_scoped_prefixes(query: str, all_file_paths: List[str]) -> List[str]:
    """Match directory names or paths explicitly mentioned in the user's query."""
    if not query:
        return []
    query_lower = query.lower().replace("\\", "/")

    # Collect all directory prefixes present in the repository
    dir_set: set[str] = set()
    for fp in all_file_paths:
        norm = fp.replace("\\", "/")
        parts = norm.split("/")[:-1]
        for depth in range(1, len(parts) + 1):
            dir_set.add("/".join(parts[:depth]))

    # 1. Prefer explicit slash-separated paths mentioned in the query (most specific first)
    explicit_matches: List[str] = []
    for d in sorted(dir_set, key=lambda s: (-s.count("/"), -len(s))):
        if "/" not in d:
            continue
        d_lower = d.lower()
        if re.search(rf"(?<![a-z0-9_/-]){re.escape(d_lower)}(?![a-z0-9_/-])", query_lower):
            if not any(existing.startswith(d + "/") for existing in explicit_matches):
                explicit_matches.append(d)

    if explicit_matches:
        return explicit_matches

    # 2. Otherwise match standalone folder names (excluding paths with slashes around them)
    basename_matches: List[str] = []
    for d in sorted(dir_set, key=lambda s: (s.count("/"), len(s))):
        d_lower = d.lower()
        basename = d_lower.split("/")[-1]
        if len(basename) < 3 or basename in _IGNORED_SCOPE_WORDS:
            continue
        if re.search(rf"(?<![a-z0-9_/-]){re.escape(basename)}(?![a-z0-9_/-])", query_lower):
            if not any(d == existing or d.startswith(existing + "/") for existing in basename_matches):
                basename_matches.append(d)
    return basename_matches


def _core_priority_key(fp: str, scoped_files: set[str]) -> tuple:
    norm = "/" + fp.replace("\\", "/").lower()
    in_scope = 0 if fp in scoped_files else 1
    fname = norm.split("/")[-1]
    is_test = 1 if ("/test" in norm or fname.startswith("test_") or ".test." in fname or ".spec." in fname) else 0
    is_core = 0 if any(hint in norm for hint in CORE_PATH_HINTS) else 1
    is_doc = 0 if any(pat == fname or fname.startswith("readme.") for pat in DOC_AND_CONFIG_PATTERNS) else 1
    return (in_scope, is_test, is_core, is_doc, fp.count("/"), fp.lower())


def _build_ast_outlines(nodes: List[Dict[str, Any]], file_paths: List[str], max_chars: int = 40_000) -> str:
    """Build compact per-file AST outlines (classes, functions, signatures, docstrings) from graph_data."""
    symbols_by_path: Dict[str, List[Dict[str, Any]]] = {}
    for node in nodes:
        nid = node.get("id")
        syms = node.get("symbols") or []
        if nid and syms:
            symbols_by_path[nid] = syms

    lines: List[str] = []
    used = 0
    for fp in file_paths:
        syms = symbols_by_path.get(fp, [])
        if not syms:
            entry = f"- {fp} (no extracted symbols)"
        else:
            sym_strs: List[str] = []
            for sym in syms[:12]:
                s_type = str(sym.get("type", "symbol"))
                s_name = str(sym.get("name", ""))
                s_sig = str(sym.get("signature", "")).strip()
                doc = str(sym.get("docstring") or "").strip().splitlines()[0][:100] if sym.get("docstring") else ""
                label = s_sig if s_sig else f"{s_type} {s_name}"
                if doc:
                    label = f"{label} — {doc}"
                sym_strs.append(f"  * {label}")
            if len(syms) > 12:
                sym_strs.append(f"  * ... (+{len(syms) - 12} more symbols)")
            entry = f"- {fp}\n" + "\n".join(sym_strs)
        if used + len(entry) + 1 > max_chars:
            lines.append("... [Remaining AST outlines truncated to fit model limits]")
            break
        lines.append(entry)
        used += len(entry) + 1
    return "\n".join(lines) if lines else "(No AST symbol outlines available)"


async def repo_summary_node(state: AgentState) -> Dict[str, Any]:
    """
    Agent that summarizes codebase architecture or explains every file in a scoped directory.
    Prioritizes folder-scoped files, includes AST symbol outlines for all files,
    loads full contents up to the model context budget, and uses Gemini Context Cache when active.
    """
    pg_client = get_pg()
    llm = resolve_llm_from_state(state)
    provider = (state.get("llm_config") or {}).get("provider", "google")
    repo_id = state.get("repo_id")
    user_id = state.get("user_id")
    user_query = state.get("user_query", "")
    if not user_query and state.get("messages"):
        raw_last = state["messages"][-1].content
        user_query = raw_last if isinstance(raw_last, str) else str(raw_last)

    # 1. Fetch repo name from Postgres
    repo_info = await pg_client.get_repo(repo_id=repo_id, user_id=user_id)
    repo_name = "Unknown Repository"
    if repo_info and "github_url" in repo_info:
        url = repo_info["github_url"].rstrip("/")
        repo_name = url.split("/")[-1]

    # 2. Fetch graph metadata
    graph = await pg_client.get_repo_graph(repo_id, user_id)
    if not graph:
        return {"messages": [AIMessage(content="Codebase graph structure not found. Please sync the repository first.")]}

    stats = graph.get("stats", {})
    graph_data = graph.get("graph_data", {})
    nodes = graph_data.get("nodes", [])

    all_file_nodes = [node for node in nodes if node.get("type") == "file" or node.get("id")]
    all_file_paths = sorted({node["id"] for node in all_file_nodes if "id" in node})

    # Detect directory scopes mentioned in the user's query (e.g., "backend", "backend/app")
    scoped_prefixes = _detect_scoped_prefixes(user_query, all_file_paths)
    scoped_files = [
        fp for fp in all_file_paths
        if any(fp.replace("\\", "/").startswith(p + "/") for p in scoped_prefixes)
    ]
    scoped_set = set(scoped_files)

    # Format stats
    languages_stats = []
    for lang, count in stats.get("languages", {}).items():
        sample_files = [node["id"] for node in all_file_nodes if node.get("language") == lang][:25]
        languages_stats.append({
            "language": lang,
            "count": count,
            "sample_files": sample_files,
        })

    summary_data = {
        "repository_name": repo_name,
        "scoped_directories": scoped_prefixes or None,
        "scoped_file_count": len(scoped_files) if scoped_files else None,
        "latest_commit_sha": repo_info.get("last_synced_commit") if repo_info else None,
        "latest_commit_message": repo_info.get("last_synced_commit_msg") if repo_info else None,
        "latest_commit_synced_at": repo_info.get("last_synced_at") if repo_info else None,
        "latest_commit_changed_files": repo_info.get("last_commit_changed_files") if repo_info else None,
        "languages": languages_stats,
        "total_classes": stats.get("classes_count", 0),
        "total_functions": stats.get("functions_count", 0),
        "total_files": len(all_file_paths),
    }

    # 3. Try Gemini Context Cache when available so the model can inspect EVERY file verbatim
    if provider == "google":
        req_model = (state.get("llm_config") or {}).get("model", "gemini-3.5-flash-lite")
        cache_model = req_model if req_model in ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] else "gemini-3.5-flash-lite"
        cache_mgr = ContextCacheManager(pg_client)
        cache_name = await cache_mgr.get_or_create_cache(repo_id, user_id, cache_model)
        if cache_name:
            try:
                api_key = os.environ.get("GOOGLE_API_KEY")
                client = genai.Client(api_key=api_key)
                target_list = scoped_files if scoped_files else all_file_paths
                target_preview = "\n".join(f"- {fp}" for fp in target_list[:400])
                scope_label = (
                    f"SCOPED DIRECTORIES: {', '.join(scoped_prefixes)} ({len(scoped_files)} files)"
                    if scoped_files
                    else f"FULL REPOSITORY ({len(all_file_paths)} files)"
                )
                prompt = (
                    f"{REPO_SUMMARY_PROMPT}\n\n"
                    f"Repository Name: {repo_name}\n"
                    f"{scope_label}\n\n"
                    f"=== RAW DATABASE METADATA ===\n{json.dumps(summary_data, indent=2)}\n\n"
                    f"=== TARGET FILE LIST ===\n{target_preview}\n\n"
                    f"User Question: {user_query}\n\n"
                    f"INSTRUCTION: Use the FULL cached repository source code to answer accurately. "
                    f"If the user asked to explain each file in a folder or scope, cover every target file "
                    f"grouped by directory/layer with exact file paths and symbol names.\n"
                    f"OUTPUT RULE: Start directly with your clean, structured Markdown response. "
                    f"Do NOT output <think>, <thinking>, or internal reasoning."
                )

                def call_gemini():
                    return client.models.generate_content(
                        model=cache_model,
                        contents=prompt,
                        config=types.GenerateContentConfig(cached_content=cache_name),
                    )

                response = await asyncio.to_thread(call_gemini)
                sources_list = [{"file_path": fp} for fp in target_list[:20]]
                trace_steps = [
                    {
                        "title": "Repository scope detected",
                        "summary": scope_label,
                        "details": scoped_prefixes if scoped_prefixes else ["Entire indexed repository"],
                    },
                    {
                        "title": "Context cache loaded",
                        "summary": f"Gemini cache hit ({cache_model}) — full source available for all {len(all_file_paths)} files.",
                        "details": [f"Cache: {cache_name}", f"Target files listed: {len(target_list)}"],
                    },
                ]
                return {
                    "messages": [
                        AIMessage(
                            content=response.text or "",
                            additional_kwargs={"sources": sources_list, "trace_steps": trace_steps},
                        )
                    ]
                }
            except Exception as e:
                logger.exception("Repo summary cache query failed, falling back to budgeted context: %s", str(e))

    # 4. Budgeted non-cached context: Docs/manifests + full source of scoped/core files + AST outlines for all files
    context_window = (state.get("llm_config") or {}).get("context_window", 1_000_000)
    total_char_budget = min(int(context_window * 2.5), 320_000)
    outline_budget = min(45_000, int(total_char_budget * 0.25))
    doc_budget = min(40_000, int(total_char_budget * 0.20))
    code_budget = max(20_000, total_char_budget - outline_budget - doc_budget)

    doc_paths_to_fetch = [
        fp for fp in all_file_paths
        if any(pat == fp.lower().split("/")[-1] or fp.lower().split("/")[-1].startswith("readme.") for pat in DOC_AND_CONFIG_PATTERNS)
    ]

    # Prioritize scoped files first (so "explain each file in backend" loads backend/* instead of frontend/*!)
    prioritized_code_paths = sorted(
        (scoped_files if scoped_files else all_file_paths),
        key=lambda fp: _core_priority_key(fp, scoped_set),
    )
    # Remove docs already queued separately and cap DB fetch count reasonably
    doc_set = set(doc_paths_to_fetch)
    code_paths_to_fetch = [fp for fp in prioritized_code_paths if fp not in doc_set][:80]

    # Fetch docs + prioritized code files in parallel-safe single query
    all_fetch_paths = list(dict.fromkeys(doc_paths_to_fetch + code_paths_to_fetch))
    fetched_files = await pg_client.get_repo_files(repo_id, user_id, all_fetch_paths) if all_fetch_paths else []
    file_map = {f["file_path"]: f for f in fetched_files}

    # Build docs/manifests section within doc_budget
    doc_context_parts: List[str] = []
    doc_used = 0
    loaded_doc_paths: List[str] = []
    for fp in doc_paths_to_fetch:
        content = (file_map.get(fp) or {}).get("content", "")
        if not content:
            continue
        remaining = doc_budget - doc_used
        if remaining <= 200:
            break
        per_file_cap = min(15_000, remaining)
        snippet = content if len(content) <= per_file_cap else content[:per_file_cap] + "\n...[TRUNCATED FOR SIZE]..."
        block = f"--- FILE: {fp} ---\n{snippet}\n"
        doc_context_parts.append(block)
        doc_used += len(block)
        loaded_doc_paths.append(fp)
    doc_context_str = "\n".join(doc_context_parts) if doc_context_parts else "(No README or manifest configuration files found)"

    # Build full code files section within code_budget
    code_context_parts: List[str] = []
    code_used = 0
    loaded_code_paths: List[str] = []
    omitted_code_paths: List[str] = []
    for fp in code_paths_to_fetch:
        content = (file_map.get(fp) or {}).get("content", "")
        if not content:
            continue
        remaining = code_budget - code_used
        if remaining <= 400:
            omitted_code_paths.append(fp)
            continue
        per_file_cap = min(18_000, remaining)
        snippet = content if len(content) <= per_file_cap else content[:per_file_cap] + "\n...[TRUNCATED FOR SIZE]..."
        block = f"--- FILE: {fp} ---\n{snippet}\n"
        code_context_parts.append(block)
        code_used += len(block)
        loaded_code_paths.append(fp)
    code_context_str = "\n".join(code_context_parts) if code_context_parts else "(No source file contents loaded)"

    # Build file tree (prioritizing scoped files first)
    ordered_tree_paths = scoped_files + [fp for fp in all_file_paths if fp not in scoped_set]
    tree_lines = [f"- {fp}" for fp in ordered_tree_paths[:300]]
    if len(ordered_tree_paths) > 300:
        tree_lines.append(f"... and {len(ordered_tree_paths) - 300} more files.")
    file_tree_str = "\n".join(tree_lines)

    # Build AST symbol outlines for ALL files (prioritizing scoped files first)
    ast_outlines_str = _build_ast_outlines(nodes, ordered_tree_paths, max_chars=outline_budget)

    scope_banner = (
        f"Scoped Directories Detected: {', '.join(scoped_prefixes)} ({len(scoped_files)} files)\n"
        if scoped_prefixes
        else "Scope: Whole Repository\n"
    )
    omitted_note = (
        f"\nFiles exceeding full-source budget (still covered via AST outlines above): {', '.join(omitted_code_paths[:30])}\n"
        if omitted_code_paths
        else ""
    )

    context = (
        f"Repository Name: {repo_name}\n"
        f"{scope_banner}\n"
        f"=== RAW DATABASE METADATA ===\n"
        f"{json.dumps(summary_data, indent=2)}\n\n"
        f"=== REPOSITORY FILE TREE ===\n"
        f"{file_tree_str}\n\n"
        f"=== AST SYMBOL OUTLINES (ALL INDEXED FILES) ===\n"
        f"{ast_outlines_str}\n\n"
        f"=== DOCUMENTATION & MANIFESTS ({len(loaded_doc_paths)} files) ===\n"
        f"{doc_context_str}\n\n"
        f"=== FULL SOURCE FILES ({len(loaded_code_paths)} files loaded) ===\n"
        f"{code_context_str}\n"
        f"{omitted_note}\n"
        f"INSTRUCTION FOR REPO SUMMARY:\n"
        f"Synthesize the metadata, file tree, AST symbol outlines, docs/manifests, and full source files above "
        f"to answer the user's question thoroughly and accurately. "
        f"If the user asked about a specific directory or every file in it, walk through each file grouped by layer/folder."
    )

    messages = [
        SystemMessage(content=REPO_SUMMARY_PROMPT),
        *state.get("messages", []),
        SystemMessage(content=f"{context}\n\nOUTPUT RULE: Start directly with your clean, structured Markdown response. Do NOT output <think>, <thinking>, or internal reasoning."),
    ]

    sources_list = [{"file_path": fp} for fp in (loaded_code_paths + loaded_doc_paths)[:20]]
    await emit_trace(
        "scope_detect",
        "Repository scope detected",
        (
            f"Matched {', '.join(scoped_prefixes)} ({len(scoped_files)} files)"
            if scoped_prefixes
            else f"Full repository ({len(all_file_paths)} files)"
        ),
        status="complete",
        details=scoped_prefixes if scoped_prefixes else ["Prioritized core architecture & manifest files."],
    )
    await emit_trace(
        "outline_load",
        "Context & AST outlines loaded",
        f"{len(loaded_code_paths)} source · {len(loaded_doc_paths)} docs · {len(ordered_tree_paths)} outlines",
        status="complete",
        details=[
            *(f"Loaded: {fp}" for fp in loaded_code_paths[:12]),
            *([f"… and {len(loaded_code_paths) - 12} more files"] if len(loaded_code_paths) > 12 else []),
        ],
    )
    await emit_sources(sources_list)
    await emit_trace(
        "synthesis",
        "Drafting repository summary",
        "Synthesizing architecture, modules, and entry points…",
        status="active",
    )
    response = await llm.ainvoke(messages, config={"tags": ["final_answer"]})

    trace_steps = [
        {
            "title": "Repository scope detected",
            "summary": (
                f"Matched {', '.join(scoped_prefixes)} ({len(scoped_files)} files)"
                if scoped_prefixes
                else f"Full repository ({len(all_file_paths)} files)"
            ),
            "details": scoped_prefixes if scoped_prefixes else ["No folder filter detected; prioritized core architecture files."],
        },
        {
            "title": "Context & AST outlines loaded",
            "summary": f"{len(loaded_code_paths)} source files, {len(loaded_doc_paths)} docs/manifests, AST outlines for {len(ordered_tree_paths)} files",
            "details": [
                *(f"Loaded: {fp}" for fp in loaded_code_paths[:15]),
                *([f"... and {len(loaded_code_paths) - 15} more loaded files"] if len(loaded_code_paths) > 15 else []),
                *([f"Outline-only (budget): {len(omitted_code_paths)} files"] if omitted_code_paths else []),
            ],
        },
    ]
    if hasattr(response, "additional_kwargs"):
        response.additional_kwargs["sources"] = sources_list
        response.additional_kwargs["trace_steps"] = trace_steps
    return {"messages": [response]}
