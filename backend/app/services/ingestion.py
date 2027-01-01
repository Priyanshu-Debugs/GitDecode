"""
GitDecode — Hybrid Clone-Once + API Incremental Sync Engine
==========================================================
- Initial sync (new repo with no ``last_synced_commit``): performed via
  fast ``git clone --depth 1`` in ``inngest_fns.py`` using the shared AST
  parsing & deterministic ``git_blob_sha`` helpers here.
- Subsequent syncs (already-indexed repo): uses GitHub's Commits + Compare +
  Blobs REST APIs to fetch, parse, and upsert **only** the files that actually
  changed between ``last_synced_commit`` and remote ``HEAD`` — never re-cloning
  and never falsely re-indexing unchanged files even on legacy repos whose
  stored ``checksum`` came from Python's ``hash()``.
"""

from __future__ import annotations

import logging
import os
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable

from app.services.github import (
    CommitInfo,
    DEFAULT_MAX_FILE_BYTES,
    GitHubAPIError,
    GitHubClient,
    max_bytes_for_path,
    should_index_path,
)
from app.services.github_access import parse_owner_repo
from app.services.parsers.generic_parser import parse_generic_file, parse_notebook_file
from app.services.parsers.python_parser import parse_python_file
from app.services.parsers.ts_parser import parse_ts_file

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class IncrementalSyncResult:
    mode: str  # "noop" | "incremental" | "needs_full_clone"
    commit: CommitInfo | None = None
    added_count: int = 0
    modified_count: int = 0
    deleted_count: int = 0
    saved_files: int = 0
    reason: str = ""


def normalize_language(file_path: str) -> str:
    """Map file extension to the canonical language name used across GitDecode."""
    ext = os.path.splitext(file_path)[1].lower().lstrip(".")
    language = ext or "text"
    if language == "tsx":
        return "typescript"
    if language == "jsx":
        return "javascript"
    if language == "yml":
        return "yaml"
    return language


def resolve_import_path(
    import_stmt: str, source_file: str, all_files: list[str]
) -> str | None:
    """Resolve an import statement to a file path within ``all_files``."""
    import_stmt = import_stmt.strip()

    # 1. TypeScript / JavaScript relative & alias imports
    ts_match = re.search(r"from\s+['\"]([^'\"]+)['\"]", import_stmt)
    if ts_match:
        import_path = ts_match.group(1)
        if import_path.startswith("."):
            source_dir = os.path.dirname(source_file)
            resolved = os.path.normpath(os.path.join(source_dir, import_path)).replace(
                os.sep, "/"
            )
            candidates = [
                resolved + ext
                for ext in (
                    ".ts",
                    ".tsx",
                    ".js",
                    ".jsx",
                    "/index.ts",
                    "/index.tsx",
                    "/index.js",
                )
            ]
            for candidate in candidates:
                candidate = os.path.normpath(candidate).replace(os.sep, "/")
                if candidate in all_files:
                    return candidate
        else:
            clean_path = re.sub(r"^@\/", "", import_path)
            for file in all_files:
                if file.endswith(clean_path) or clean_path in file:
                    return file

    # 2. Python imports
    py_from_match = re.search(r"from\s+([\w\.]+)\s+import", import_stmt)
    py_import_match = re.search(r"^import\s+([\w\.]+)", import_stmt)
    module_path = py_from_match.group(1) if py_from_match else (
        py_import_match.group(1) if py_import_match else None
    )

    if module_path:
        if module_path.startswith("."):
            dots_count = len(module_path) - len(module_path.lstrip("."))
            stripped_module = module_path.lstrip(".")
            parts = source_file.split("/")
            if len(parts) >= dots_count:
                source_dir_parts = parts[:-dots_count] if dots_count > 1 else parts[:-1]
                resolved_base = "/".join(source_dir_parts)
                resolved_module = (
                    f"{resolved_base}/{stripped_module.replace('.', '/')}"
                    if resolved_base
                    else stripped_module.replace(".", "/")
                )
                for ext in (".py", "/__init__.py"):
                    candidate = os.path.normpath(resolved_module + ext).replace(
                        os.sep, "/"
                    )
                    if candidate in all_files:
                        return candidate
        else:
            path_converted = module_path.replace(".", "/")
            for file in all_files:
                if file.endswith(f"{path_converted}.py") or file.endswith(
                    f"{path_converted}/__init__.py"
                ):
                    return file

    # 3. Generic multi-language fallback
    clean_stmt = import_stmt.strip().strip(";").strip("'").strip('"')
    cleaned_path = clean_stmt.replace("\\", "/").replace(".", "/")
    basename = cleaned_path.split("/")[-1].lower()
    if basename and len(basename) > 2:
        for file in all_files:
            file_lower = file.lower()
            fname_no_ext = os.path.splitext(file_lower.split("/")[-1])[0]
            if fname_no_ext == basename or file_lower.endswith(cleaned_path):
                return file

    return None


def parse_content_for_graph(
    rel_path: str,
    content: str,
    blob_sha: str,
    repo_id: str,
    user_id: str,
    all_file_paths: list[str],
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """AST-parse in-memory file content and return ``(file_node, outgoing_edges)``."""
    ext = os.path.splitext(rel_path)[1].lower()

    if ext == ".py":
        parsed = parse_python_file(content, rel_path, repo_id, user_id)
    elif ext in (".ts", ".tsx", ".js", ".jsx"):
        parsed = parse_ts_file(content, rel_path, repo_id, user_id)
    elif ext == ".ipynb":
        parsed = parse_notebook_file(content, rel_path, repo_id, user_id)
    else:
        parsed = parse_generic_file(content, rel_path, repo_id, user_id)

    symbols: list[dict[str, Any]] = []
    for label, props in parsed.get("nodes", []):
        if label == "File" or props.get("file_path") != rel_path:
            continue
        symbol: dict[str, Any] = {
            "type": label.lower(),
            "name": props["name"],
            "start_line": props["start_line"],
            "end_line": props["end_line"],
            "docstring": props.get("docstring"),
            "signature": props.get("signature", ""),
        }
        if label == "Function":
            symbol["is_async"] = props.get("is_async", False)
        symbols.append(symbol)

    language = normalize_language(rel_path)
    file_node: dict[str, Any] = {
        "id": rel_path,
        "label": os.path.basename(rel_path),
        "type": "file",
        "language": language,
        "size_bytes": len(content.encode("utf-8")),
        "checksum": blob_sha,
        "symbols": symbols,
    }

    new_edges: list[dict[str, Any]] = []
    for import_stmt in parsed.get("raw_imports", []):
        target_file = resolve_import_path(import_stmt, rel_path, all_file_paths)
        if target_file and target_file != rel_path:
            new_edges.append({"source": rel_path, "target": target_file, "type": "IMPORTS"})

    for rel_type, start_props, end_props in parsed.get("edges", []):
        if rel_type == "CALLS":
            new_edges.append({
                "source": f"{start_props['caller_file']}#{start_props['caller_name']}",
                "target": f"{start_props['callee_file']}#{start_props['callee_name']}",
                "type": "CALLS",
                "line": start_props.get("line"),
            })
        elif rel_type == "HAS_METHOD":
            new_edges.append({
                "source": f"{start_props['file_path']}#{start_props['class_name']}",
                "target": f"{start_props['file_path']}#{end_props['name']}",
                "type": "HAS_METHOD",
            })

    return file_node, new_edges


def compute_graph_stats(nodes: list[dict[str, Any]]) -> dict[str, Any]:
    """Recompute exact aggregate graph statistics from the merged node list."""
    classes_count = 0
    functions_count = 0
    languages: dict[str, int] = {}

    for node in nodes:
        lang = node.get("language") or "text"
        languages[lang] = languages.get(lang, 0) + 1
        for sym in node.get("symbols") or []:
            sym_type = sym.get("type")
            if sym_type == "class":
                classes_count += 1
            elif sym_type == "function":
                functions_count += 1

    return {
        "files_count": len(nodes),
        "classes_count": classes_count,
        "functions_count": functions_count,
        "languages": languages,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }


StatusCallback = Callable[[str], Awaitable[Any]]


async def run_incremental_github_sync(
    pg_client: Any,
    github_client: GitHubClient,
    repo_id: str,
    user_id: str,
    repo_url: str,
    branch: str,
    last_synced_commit: str,
    max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
    blob_concurrency: int = 10,
    on_status: StatusCallback | None = None,
    on_content_changed: Callable[[], Awaitable[Any]] | None = None,
) -> IncrementalSyncResult:
    """Update **only** changed files for an already-indexed GitHub repository via Compare API.

    Returns ``IncrementalSyncResult(mode="needs_full_clone", ...)`` if history
    was force-pushed/rewritten (404/422) or >300 files changed in one sync so
    the caller can cleanly fall back to a one-time ``git clone --depth 1``.
    """
    parsed_url = parse_owner_repo(repo_url)
    if not parsed_url:
        raise ValueError(f"Invalid GitHub repository URL: {repo_url}")
    owner, repo = parsed_url

    async def _set_status(stage: str) -> None:
        if on_status is not None:
            await on_status(stage)

    await _set_status("checking")
    commit = await github_client.get_branch_head(owner, repo, branch)

    # 1. Exact same HEAD commit -> immediate no-op (preserve previous changed files!)
    if commit.sha == last_synced_commit:
        logger.info("No-op sync for %s/%s (%s already indexed).", owner, repo, commit.sha[:7])
        return IncrementalSyncResult(mode="noop", commit=commit)

    # 2. Fetch exact changed file list between last_synced_commit and HEAD
    try:
        compare = await github_client.compare_commits(owner, repo, last_synced_commit, commit.sha)
    except GitHubAPIError as exc:
        if exc.status_code in (404, 422):
            logger.warning(
                "Compare %s...%s failed (%s) on %s/%s; falling back to full clone.",
                last_synced_commit[:7], commit.sha[:7], exc.status_code, owner, repo,
            )
            return IncrementalSyncResult(
                mode="needs_full_clone",
                commit=commit,
                reason=f"compare_unavailable_{exc.status_code}",
            )
        raise

    if compare.truncated:
        logger.warning(
            "Compare %s...%s on %s/%s hit 300-file cap; falling back to full clone.",
            last_synced_commit[:7], commit.sha[:7], owner, repo,
        )
        return IncrementalSyncResult(
            mode="needs_full_clone",
            commit=commit,
            reason="compare_truncated",
        )

    # Classify exact file operations (ignoring binaries/lockfiles/build dirs)
    added_paths: list[str] = []
    modified_paths: list[str] = []
    deleted_paths: list[str] = []
    blob_items_to_fetch: list[tuple[str, str]] = []

    for change in compare.files:
        if change.status == "removed":
            deleted_paths.append(change.path)
            continue

        if change.status == "renamed" and change.previous_path:
            deleted_paths.append(change.previous_path)

        if not should_index_path(change.path, max_file_bytes=max_file_bytes):
            continue

        if not change.sha:
            continue

        if change.status in ("added", "copied", "renamed"):
            added_paths.append(change.path)
            blob_items_to_fetch.append((change.path, change.sha))
        elif change.status in ("modified", "changed"):
            modified_paths.append(change.path)
            blob_items_to_fetch.append((change.path, change.sha))

    # Deduplicate deleted paths preserving order
    deleted_paths = list(dict.fromkeys(deleted_paths))
    commit_meta = {
        **commit.to_meta(),
        "added": added_paths,
        "modified": modified_paths,
        "deleted": deleted_paths,
    }
    flat_changed_paths = list(dict.fromkeys([*added_paths, *modified_paths, *deleted_paths]))

    # Commit advanced, but only ignored files (e.g. lockfiles/images) changed
    if not flat_changed_paths:
        logger.info(
            "Commit %s -> %s on %s/%s has no indexable code changes.",
            last_synced_commit[:7], commit.sha[:7], owner, repo,
        )
        await pg_client.update_repo_sync_commit(
            repo_id=repo_id,
            user_id=user_id,
            commit_sha=commit.sha,
            commit_msg=commit.message or commit.subject,
            changed_files=[],
            commit_meta=commit_meta,
        )
        return IncrementalSyncResult(mode="incremental", commit=commit)

    # 3. Fetch ONLY added/modified/renamed blobs in parallel
    await _set_status("fetching")
    fetched_contents = await github_client.fetch_blobs_parallel(
        owner, repo, blob_items_to_fetch, concurrency=blob_concurrency
    )

    # 4. Load existing graph + file path list and merge incrementally in memory
    await _set_status("parsing")
    existing_graph_row = await pg_client.get_repo_graph(repo_id, user_id)
    existing_graph = (
        existing_graph_row.get("graph_data")
        if existing_graph_row and existing_graph_row.get("graph_data")
        else {"nodes": [], "edges": []}
    )
    existing_file_rows = await pg_client.get_all_repo_file_paths(repo_id, user_id)

    deleted_set = set(deleted_paths)
    modified_set = set(modified_paths)
    stale_outgoing = deleted_set | modified_set

    # Compute the updated full file path list BEFORE resolving imports
    new_all_file_paths_set = {
        row["file_path"] for row in (existing_file_rows or [])
        if row.get("file_path") and row["file_path"] not in deleted_set
    }
    for path, _ in blob_items_to_fetch:
        if path in fetched_contents:
            new_all_file_paths_set.add(path)
    new_all_file_paths = sorted(new_all_file_paths_set)

    nodes_by_id: dict[str, dict[str, Any]] = {
        n["id"]: n for n in existing_graph.get("nodes", [])
        if n.get("id") and n["id"] not in deleted_set
    }
    merged_edges: list[dict[str, Any]] = [
        e for e in existing_graph.get("edges", [])
        if e.get("source", "").split("#")[0] not in stale_outgoing
        and e.get("target", "").split("#")[0] not in deleted_set
    ]

    files_to_upsert: list[dict[str, Any]] = []
    for path, blob_sha in blob_items_to_fetch:
        content = fetched_contents.get(path)
        if content is None:
            continue
        size_bytes = len(content.encode("utf-8"))
        per_file_limit = max_bytes_for_path(path, max_file_bytes)
        if size_bytes > per_file_limit:
            logger.info("Skipping oversized fetched blob %s (%d bytes > %d)", path, size_bytes, per_file_limit)
            continue

        file_node, new_edges = parse_content_for_graph(
            rel_path=path,
            content=content,
            blob_sha=blob_sha,
            repo_id=repo_id,
            user_id=user_id,
            all_file_paths=new_all_file_paths,
        )
        nodes_by_id[path] = file_node
        merged_edges.extend(new_edges)

        files_to_upsert.append({
            "repo_id": repo_id,
            "user_id": user_id,
            "file_path": path,
            "language": file_node["language"],
            "content": content,
            "size_bytes": size_bytes,
            "checksum": blob_sha,
        })

    merged_nodes = sorted(nodes_by_id.values(), key=lambda n: n["id"])
    merged_graph = {"nodes": merged_nodes, "edges": merged_edges}
    merged_stats = compute_graph_stats(merged_nodes)

    # 5. Persist: deletes -> upserts -> merged graph -> commit SHA -> non-fatal cache/diagrams
    await _set_status("saving")
    if deleted_paths:
        await pg_client.delete_repo_files_by_paths(repo_id, user_id, deleted_paths)

    if files_to_upsert:
        for i in range(0, len(files_to_upsert), 50):
            await pg_client.upsert_repo_files(files_to_upsert[i: i + 50])

    await pg_client.save_repo_graph(repo_id, user_id, merged_graph, merged_stats)

    await pg_client.update_repo_sync_commit(
        repo_id=repo_id,
        user_id=user_id,
        commit_sha=commit.sha,
        commit_msg=commit.message or commit.subject,
        changed_files=flat_changed_paths,
        commit_meta=commit_meta,
    )

    if on_content_changed is not None:
        try:
            await on_content_changed()
        except Exception as exc:
            logger.warning(
                "Post-sync cache/diagram refresh failed for repo %s (commit %s already saved): %s",
                repo_id, commit.sha[:7], exc,
            )

    return IncrementalSyncResult(
        mode="incremental",
        commit=commit,
        added_count=len(added_paths),
        modified_count=len(modified_paths),
        deleted_count=len(deleted_paths),
        saved_files=len(files_to_upsert),
    )
