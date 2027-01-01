"""
GitDecode — Inngest Background Workers
======================================
Hybrid clone-once + incremental API sync pipeline:
1. First-time sync (no ``last_synced_commit`` or empty DB): runs a fast
   ``git clone --depth 1`` to index the entire repo properly and stores
   deterministic Git blob SHA-1 checksums.
2. Subsequent syncs (already-indexed GitHub repo): uses GitHub's Commits,
   Compare, and Blobs REST APIs to fetch, parse, and update **only** the
   files that actually changed (no re-cloning, no re-indexing unchanged files,
   and safe even on legacy repos whose old checksums used Python ``hash()``).
3. If Compare history is unavailable (force-push / >300 files), falls back
   to a clean ``git clone --depth 1`` for that repository only.
4. No background auto-resync cron: already-indexed repos are never touched
   unless the user triggers a re-sync or a GitHub push webhook arrives for
   that specific repository and branch.
"""

from __future__ import annotations

import asyncio
import logging
import os
import shutil
import stat
import subprocess
import tempfile
import zipfile
from typing import Any

import inngest

from app.api.routes.repos import inngest_client
from app.core.config import get_settings
from app.db.pg_client import SupabasePGClient
from app.services.context_caching import ContextCacheManager
from app.services.diagram_generator import DiagramGenerator
from app.services.github import (
    GitHubClient,
    git_blob_sha,
    max_bytes_for_path,
    should_index_path,
)
from app.services.ingestion import (
    compute_graph_stats,
    parse_content_for_graph,
    run_incremental_github_sync,
)

logger = logging.getLogger(__name__)


def _force_remove_dir(path: str) -> None:
    if not os.path.exists(path):
        return

    def handle_remove_readonly(func, p, exc_info):
        try:
            os.chmod(p, stat.S_IWRITE)
            func(p)
        except Exception:
            pass

    try:
        shutil.rmtree(path, onerror=handle_remove_readonly)
    except Exception:
        pass


def _clone_and_parse_full(
    repo_id: str,
    user_id: str,
    repo_url: str,
    branch: str,
    github_token: str | None,
    zip_path: str | None,
    is_local: bool,
    max_file_bytes: int,
) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any], str | None, str | None]:
    """Perform a clean one-time ``git clone --depth 1`` (or local zip extract) and full AST parse.

    Returns:
        ``(files_to_save, graph_data, stats, head_sha, head_msg)``
    """
    temp_dir = os.path.join(tempfile.gettempdir(), f"gitdecode_{repo_id}")
    _force_remove_dir(temp_dir)
    head_sha: str | None = None
    head_msg: str | None = None

    try:
        if is_local and zip_path:
            os.makedirs(temp_dir, exist_ok=True)
            with zipfile.ZipFile(zip_path, "r") as zip_ref:
                zip_ref.extractall(temp_dir)
            try:
                os.remove(zip_path)
            except OSError:
                pass
        else:
            clone_url = repo_url
            if github_token and "github.com/" in repo_url:
                clean_target = repo_url.replace("https://github.com/", "").rstrip("/").removesuffix(".git")
                clone_url = f"https://x-access-token:{github_token}@github.com/{clean_target}.git"

            git_env = os.environ.copy()
            git_env["GIT_TERMINAL_PROMPT"] = "0"
            git_env["GCM_INTERACTIVE"] = "never"

            cmd = [
                "git", "-c", "credential.helper=", "clone",
                "--depth", "1", "--branch", branch, clone_url, temp_dir,
            ]
            result = subprocess.run(cmd, capture_output=True, env=git_env)
            if result.returncode != 0:
                logger.warning("Failed to clone branch '%s'; falling back to default branch.", branch)
                _force_remove_dir(temp_dir)
                fallback_cmd = [
                    "git", "-c", "credential.helper=", "clone",
                    "--depth", "1", clone_url, temp_dir,
                ]
                result = subprocess.run(fallback_cmd, capture_output=True, env=git_env)
                if result.returncode != 0:
                    stderr_text = result.stderr.decode("utf-8", errors="ignore")
                    raise RuntimeError(f"Git clone failed: {stderr_text}")

            r_sha = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, cwd=temp_dir)
            r_msg = subprocess.run(["git", "log", "-1", "--format=%s"], capture_output=True, cwd=temp_dir)
            head_sha = r_sha.stdout.decode("utf-8", errors="ignore").strip() if r_sha.returncode == 0 else None
            head_msg = r_msg.stdout.decode("utf-8", errors="ignore").strip() if r_msg.returncode == 0 else None

        # Walk cloned directory and collect indexable files
        all_files: list[str] = []
        for root, _, files_list in os.walk(temp_dir):
            for fname in files_list:
                full_path = os.path.join(root, fname)
                rel_path = os.path.relpath(full_path, temp_dir).replace(os.sep, "/")
                if should_index_path(rel_path):  # size checked below per file
                    all_files.append(rel_path)

        files_to_save: list[dict[str, Any]] = []
        resolved_nodes: list[dict[str, Any]] = []
        resolved_edges: list[dict[str, Any]] = []

        for rel_path in sorted(all_files):
            full_path = os.path.join(temp_dir, rel_path)
            per_file_limit = max_bytes_for_path(rel_path, max_file_bytes)
            try:
                if os.path.getsize(full_path) > per_file_limit:
                    continue
                with open(full_path, "rb") as fb:
                    raw_bytes = fb.read()
            except OSError:
                continue

            if b"\x00" in raw_bytes[:4096]:
                continue

            blob_sha = git_blob_sha(raw_bytes)
            content = raw_bytes.decode("utf-8", errors="ignore").replace("\x00", "")

            file_node, new_edges = parse_content_for_graph(
                rel_path=rel_path,
                content=content,
                blob_sha=blob_sha,
                repo_id=repo_id,
                user_id=user_id,
                all_file_paths=all_files,
            )
            resolved_nodes.append(file_node)
            resolved_edges.extend(new_edges)
            files_to_save.append({
                "repo_id": repo_id,
                "user_id": user_id,
                "file_path": rel_path,
                "language": file_node["language"],
                "content": content,
                "size_bytes": len(content.encode("utf-8")),
                "checksum": blob_sha,
            })

        graph_data = {"nodes": resolved_nodes, "edges": resolved_edges}
        stats = compute_graph_stats(resolved_nodes)
        return files_to_save, graph_data, stats, head_sha, head_msg
    finally:
        _force_remove_dir(temp_dir)


# ── Failure Handlers ────────────────────────────────────────────────

async def _on_sync_failure(ctx: inngest.Context) -> None:
    """Per-function on_failure handler for sync_github_repository."""
    try:
        original_event = ctx.event.data.get("event", {})
        event_data = original_event.get("data", {})
        repo_id = event_data.get("repo_id")
        user_id = event_data.get("user_id")
        error_info = ctx.event.data.get("error", {})
        error_msg = error_info.get("message", "Unknown error") if isinstance(error_info, dict) else str(error_info)

        if not repo_id or not user_id:
            logger.error("on_failure: missing repo_id or user_id in event data")
            return

        settings = get_settings()
        pg_client = SupabasePGClient(
            supabase_url=settings.SUPABASE_URL,
            service_role_key=settings.SUPABASE_SERVICE_ROLE_KEY,
        )

        logger.warning("on_failure: marking repo %s as failed — %s", repo_id, error_msg)
        await pg_client.update_repo_status(
            repo_id,
            user_id,
            "failed",
            detailed_status="failed",
            error_message=f"Ingestion failed: {error_msg}",
        )
        _force_remove_dir(os.path.join(tempfile.gettempdir(), f"gitdecode_{repo_id}"))
    except Exception as exc:
        logger.exception("on_failure handler itself errored: %s", exc)


# ── Main Sync Worker ────────────────────────────────────────────────

@inngest_client.create_function(
    fn_id="sync_github_repository",
    trigger=[
        inngest.TriggerEvent(event="repo/sync.requested"),
        inngest.TriggerEvent(event="repo/sync_local.requested"),
    ],
    on_failure=_on_sync_failure,
)
async def sync_github_repository(ctx: inngest.Context) -> dict[str, Any]:
    """Clone once on initial sync, then incrementally update only changed files via GitHub API."""
    step = ctx.step
    event_data = ctx.event.data
    repo_id = event_data["repo_id"]
    user_id = event_data["user_id"]
    repo_url = event_data["repo_url"]
    branch = event_data.get("branch", "main")
    github_token = event_data.get("github_token")
    zip_path = event_data.get("zip_path")
    force_full = bool(event_data.get("force", False))
    is_local = "sync_local" in ctx.event.name

    settings = get_settings()
    pg_client = SupabasePGClient(
        supabase_url=settings.SUPABASE_URL,
        service_role_key=settings.SUPABASE_SERVICE_ROLE_KEY,
    )
    effective_token = github_token or (settings.GITHUB_TOKEN or None)

    try:
        async def run_sync_step() -> dict[str, Any]:
            repo_record = await pg_client.get_repo(repo_id, user_id)
            last_commit = repo_record.get("last_synced_commit") if repo_record else None
            existing_rows = await pg_client.get_all_repo_file_paths(repo_id, user_id)
            has_existing_files = bool(existing_rows)

            async def _on_status(stage: str) -> None:
                repo = await pg_client.get_repo_by_id(repo_id, user_id)
                if repo and repo.get("detailed_status") == "cancelled":
                    raise RuntimeError("Ingestion cancelled by user.")
                await pg_client.update_repo_status(
                    repo_id, user_id, "processing", detailed_status=stage
                )

            async def _refresh_cache_and_diagrams() -> None:
                try:
                    cache_mgr = ContextCacheManager(pg_client)
                    await cache_mgr.invalidate_cache(repo_id, user_id)
                    await cache_mgr.get_or_create_cache(repo_id, user_id, settings.GEMINI_CONTEXT_MODEL)
                except Exception as exc:
                    logger.warning("Gemini context cache refresh failed for repo %s: %s", repo_id, exc)

                try:
                    await pg_client.update_repo_status(
                        repo_id, user_id, "processing", detailed_status="diagrams"
                    )
                    repo_name = repo_url.rstrip("/").removesuffix(".git").split("/")[-1]
                    generator = DiagramGenerator(pg_client)
                    diagrams = await generator.generate_all_diagrams(repo_id, repo_name, user_id)
                    await pg_client.update_repo_diagrams(repo_id, user_id, diagrams)
                except Exception as exc:
                    logger.warning("Diagram generation failed for repo %s: %s", repo_id, exc)

            # ── PATH A: Already-indexed GitHub repo → incremental Compare API ──
            if (
                not is_local
                and not force_full
                and last_commit
                and has_existing_files
                and repo_url.startswith("https://github.com/")
            ):
                logger.info(
                    "Running incremental GitHub Compare sync for repo %s (base=%s)",
                    repo_id, last_commit[:7],
                )
                async with GitHubClient(token=effective_token) as gh_client:
                    inc_result = await run_incremental_github_sync(
                        pg_client=pg_client,
                        github_client=gh_client,
                        repo_id=repo_id,
                        user_id=user_id,
                        repo_url=repo_url,
                        branch=branch,
                        last_synced_commit=last_commit,
                        max_file_bytes=settings.SYNC_MAX_FILE_BYTES,
                        blob_concurrency=settings.SYNC_BLOB_CONCURRENCY,
                        on_status=_on_status,
                        on_content_changed=_refresh_cache_and_diagrams,
                    )

                if inc_result.mode != "needs_full_clone":
                    await pg_client.update_repo_status(
                        repo_id, user_id, "completed", detailed_status="completed"
                    )
                    return {
                        "status": "success",
                        "repo_id": repo_id,
                        "mode": inc_result.mode,
                        "commit_sha": inc_result.commit.sha if inc_result.commit else last_commit,
                        "added": inc_result.added_count,
                        "modified": inc_result.modified_count,
                        "deleted": inc_result.deleted_count,
                        "saved_files": inc_result.saved_files,
                    }

                logger.warning(
                    "Incremental compare unavailable (%s) for repo %s; running one-time full clone.",
                    inc_result.reason, repo_id,
                )

            # ── PATH B: Initial sync (or local zip / force-push fallback) → git clone --depth 1 ──
            await _on_status("cloning")
            logger.info("Running full initial clone sync for %s (branch=%s)", repo_url, branch)

            files_to_save, graph_data, stats, head_sha, head_msg = await asyncio.to_thread(
                _clone_and_parse_full,
                repo_id,
                user_id,
                repo_url,
                branch,
                github_token or (settings.GITHUB_TOKEN or None),
                zip_path,
                is_local,
                settings.SYNC_MAX_FILE_BYTES,
            )

            await _on_status("saving")
            existing_paths = {f["file_path"] for f in (existing_rows or []) if f.get("file_path")}
            new_paths = {f["file_path"] for f in files_to_save}

            if files_to_save:
                for i in range(0, len(files_to_save), 50):
                    await pg_client.upsert_repo_files(files_to_save[i: i + 50])

            stale_paths = sorted(existing_paths - new_paths)
            if stale_paths:
                await pg_client.delete_repo_files_by_paths(repo_id, user_id, stale_paths)

            await pg_client.save_repo_graph(repo_id, user_id, graph_data, stats)

            if head_sha:
                await pg_client.update_repo_sync_commit(
                    repo_id=repo_id,
                    user_id=user_id,
                    commit_sha=head_sha,
                    commit_msg=head_msg,
                    changed_files=[],
                    commit_meta={
                        "sha": head_sha,
                        "branch": branch,
                        "message": head_msg or "",
                        "subject": head_msg or "",
                        "initial_snapshot": True,
                    },
                )

            await _refresh_cache_and_diagrams()

            await pg_client.update_repo_status(
                repo_id, user_id, "completed", detailed_status="completed"
            )
            return {
                "status": "success",
                "repo_id": repo_id,
                "mode": "initial_clone",
                "commit_sha": head_sha,
                "saved_files": len(files_to_save),
            }

        return await step.run("sync_repository", run_sync_step)

    except Exception as e:
        logger.exception("Ingestion failed for repo %s: %s", repo_id, str(e))
        _force_remove_dir(os.path.join(tempfile.gettempdir(), f"gitdecode_{repo_id}"))

        async def update_to_failed() -> dict[str, Any]:
            return await pg_client.update_repo_status(
                repo_id, user_id, "failed", detailed_status="failed", error_message=str(e)
            )

        await step.run("update_status_failed", update_to_failed)
        return {"status": "failed", "error": str(e), "repo_id": repo_id}


# ── Global Failure & Cancellation Handler ───────────────────────────

@inngest_client.create_function(
    fn_id="handle_function_failure",
    trigger=[
        inngest.TriggerEvent(event="inngest/function.failed"),
        inngest.TriggerEvent(event="inngest/function.cancelled"),
    ],
)
async def handle_function_failure(ctx: inngest.Context) -> dict[str, Any]:
    """Catch-all handler marking failed/cancelled sync runs in Postgres."""
    try:
        event_name = ctx.event.name
        event_data = ctx.event.data or {}
        function_id = event_data.get("function_id", "")

        error_info = event_data.get("error", {})
        if isinstance(error_info, dict) and error_info.get("message"):
            error_msg = error_info["message"]
        elif event_name == "inngest/function.cancelled":
            error_msg = "Run was manually cancelled from Inngest."
        else:
            error_msg = str(error_info) if error_info else "Unknown error"

        if "sync_github_repository" not in function_id:
            return {"handled": False}

        original_event = event_data.get("event", {})
        original_data = original_event.get("data", {})
        repo_id = original_data.get("repo_id")
        user_id = original_data.get("user_id")

        if not repo_id or not user_id:
            return {"handled": False, "reason": "missing identifiers"}

        settings = get_settings()
        pg_client = SupabasePGClient(
            supabase_url=settings.SUPABASE_URL,
            service_role_key=settings.SUPABASE_SERVICE_ROLE_KEY,
        )

        repo = await pg_client.get_repo(repo_id, user_id)
        if repo and repo.get("status") == "failed":
            return {"handled": False, "reason": "already_failed"}

        await pg_client.update_repo_status(
            repo_id,
            user_id,
            "failed",
            detailed_status="failed",
            error_message=f"Ingestion {event_name.split('.')[-1]}: {error_msg}",
        )
        _force_remove_dir(os.path.join(tempfile.gettempdir(), f"gitdecode_{repo_id}"))
        return {"handled": True, "repo_id": repo_id, "error": error_msg}
    except Exception as exc:
        logger.exception("Global failure handler itself errored: %s", exc)
        return {"handled": False, "error": str(exc)}
