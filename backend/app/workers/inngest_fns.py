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
import base64
import logging
import os
import re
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


def _scrub_secrets(text: str) -> str:
    """Redact potential tokens/credentials from git stderr or error strings."""
    if not text:
        return text
    text = re.sub(r"x-access-token:[^@\s]+@", "x-access-token:***@", text, flags=re.IGNORECASE)
    text = re.sub(r"(Authorization:\s*(?:Basic|Bearer)\s+)\S+", r"\1***", text, flags=re.IGNORECASE)
    text = re.sub(r"(gh[pousr]_[A-Za-z0-9_]{10,})", "***", text)
    return text


def _is_within_dir(root_real: str, candidate_path: str) -> bool:
    """Verify ``candidate_path`` resolves strictly within ``root_real``."""
    try:
        target_real = os.path.realpath(candidate_path)
        return os.path.commonpath([root_real, target_real]) == root_real
    except ValueError:
        return False


def _safe_extract_zip(
    zip_path: str,
    dest_dir: str,
    max_files: int = 5_000,
    max_total_bytes: int = 200 * 1024 * 1024,
    max_single_bytes: int = 25 * 1024 * 1024,
    max_ratio: float = 100.0,
) -> None:
    """Safely extract a ZIP archive with symlink, traversal, and zip-bomb protections."""
    os.makedirs(dest_dir, exist_ok=True)
    dest_real = os.path.realpath(dest_dir)
    total_written = 0
    file_count = 0

    with zipfile.ZipFile(zip_path, "r") as zip_ref:
        infos = zip_ref.infolist()
        if len(infos) > max_files:
            raise ValueError(f"Archive contains too many entries ({len(infos)} > {max_files}).")

        for info in infos:
            mode = (info.external_attr >> 16) & 0o170000
            if mode == stat.S_IFLNK:
                logger.warning("Skipping symlink entry in uploaded archive: %s", info.filename)
                continue

            if info.is_dir():
                continue

            norm_name = info.filename.replace("\\", "/")
            if norm_name.startswith("/") or re.match(r"^[A-Za-z]:", norm_name):
                raise ValueError(f"Archive contains unsafe absolute path: {info.filename}")
            parts = [p for p in norm_name.split("/") if p not in ("", ".")]
            if not parts or ".." in parts:
                raise ValueError(f"Archive contains unsafe relative path: {info.filename}")

            file_count += 1
            if file_count > max_files:
                raise ValueError(f"Archive exceeds maximum file limit ({max_files}).")

            if info.file_size > 10_240:
                comp_size = max(1, info.compress_size)
                if (info.file_size / comp_size) > max_ratio:
                    raise ValueError("Archive rejected: suspicious compression ratio detected.")

            if info.file_size > max_single_bytes:
                raise ValueError(f"Archive entry exceeds single-file limit: {info.filename}")

            target_path = os.path.join(dest_dir, *parts)
            if not _is_within_dir(dest_real, target_path):
                raise ValueError(f"Archive entry escapes target directory: {info.filename}")

            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            written_this_file = 0
            with zip_ref.open(info, "r") as src, open(target_path, "wb") as dst:
                while True:
                    chunk = src.read(65_536)
                    if not chunk:
                        break
                    written_this_file += len(chunk)
                    total_written += len(chunk)
                    if written_this_file > max_single_bytes:
                        raise ValueError(f"Extracted file exceeded size limit: {info.filename}")
                    if total_written > max_total_bytes:
                        raise ValueError("Archive rejected: total extracted size exceeds limit.")
                    dst.write(chunk)


def _read_file_nofollow(root_real: str, full_path: str, max_bytes: int) -> bytes | None:
    """Read a regular file only if it is not a symlink and resides inside ``root_real``."""
    if os.path.islink(full_path):
        return None
    if not _is_within_dir(root_real, full_path):
        return None

    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0)
    try:
        fd = os.open(full_path, flags)
    except OSError:
        return None

    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or st.st_size > max_bytes:
            return None
        with os.fdopen(fd, "rb") as fb:
            fd = -1
            data = fb.read(max_bytes + 1)
        if len(data) > max_bytes:
            return None
        return data
    except OSError:
        return None
    finally:
        if fd != -1:
            try:
                os.close(fd)
            except OSError:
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
    max_zip_files: int = 5_000,
    max_zip_extract_bytes: int = 200 * 1024 * 1024,
    max_zip_ratio: float = 100.0,
) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any], str | None, str | None]:
    """Perform a clean one-time ``git clone --depth 1`` (or local zip extract) and full AST parse."""
    temp_dir = os.path.join(tempfile.gettempdir(), f"gitdecode_{repo_id}")
    _force_remove_dir(temp_dir)
    head_sha: str | None = None
    head_msg: str | None = None

    try:
        if is_local and zip_path:
            try:
                _safe_extract_zip(
                    zip_path=zip_path,
                    dest_dir=temp_dir,
                    max_files=max_zip_files,
                    max_total_bytes=max_zip_extract_bytes,
                    max_ratio=max_zip_ratio,
                )
            finally:
                try:
                    os.remove(zip_path)
                except OSError:
                    pass
        else:
            if not re.match(r"^https://github\.com/[\w.\-]+/[\w.\-]+(?:\.git)?/?$", repo_url):
                raise ValueError("Invalid GitHub repository URL.")

            git_env = os.environ.copy()
            git_env["GIT_TERMINAL_PROMPT"] = "0"
            git_env["GCM_INTERACTIVE"] = "never"

            # Never check out symlinks, disable fsmonitor/file protocol, pass auth via extraheader (never URL)
            base_git_args = [
                "git",
                "-c", "credential.helper=",
                "-c", "core.symlinks=false",
                "-c", "core.fsmonitor=false",
                "-c", "protocol.file.allow=never",
            ]
            if github_token:
                basic_auth = base64.b64encode(f"x-access-token:{github_token}".encode("utf-8")).decode("ascii")
                base_git_args += [
                    "-c", f"http.https://github.com/.extraheader=Authorization: basic {basic_auth}",
                ]

            cmd = [
                *base_git_args,
                "clone", "--depth", "1", "--branch", branch, "--", repo_url, temp_dir,
            ]
            result = subprocess.run(cmd, capture_output=True, env=git_env, timeout=180)
            if result.returncode != 0:
                logger.warning("Failed to clone branch '%s'; falling back to default branch.", branch)
                _force_remove_dir(temp_dir)
                fallback_cmd = [
                    *base_git_args,
                    "clone", "--depth", "1", "--", repo_url, temp_dir,
                ]
                result = subprocess.run(fallback_cmd, capture_output=True, env=git_env, timeout=180)
                if result.returncode != 0:
                    stderr_text = _scrub_secrets(result.stderr.decode("utf-8", errors="ignore"))
                    raise RuntimeError(f"Git clone failed: {stderr_text[:500]}")

            r_sha = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, cwd=temp_dir, timeout=15)
            r_msg = subprocess.run(["git", "log", "-1", "--format=%s"], capture_output=True, cwd=temp_dir, timeout=15)
            head_sha = r_sha.stdout.decode("utf-8", errors="ignore").strip() if r_sha.returncode == 0 else None
            head_msg = r_msg.stdout.decode("utf-8", errors="ignore").strip() if r_msg.returncode == 0 else None

        # Walk cloned directory strictly without following symlinks
        temp_real = os.path.realpath(temp_dir)
        all_files: list[str] = []
        for root, dirs, files_list in os.walk(temp_dir, followlinks=False):
            dirs[:] = [
                d for d in dirs
                if d != ".git" and not os.path.islink(os.path.join(root, d))
            ]
            for fname in files_list:
                full_path = os.path.join(root, fname)
                if os.path.islink(full_path) or not _is_within_dir(temp_real, full_path):
                    continue
                rel_path = os.path.relpath(full_path, temp_dir).replace(os.sep, "/")
                if should_index_path(rel_path):
                    all_files.append(rel_path)

        files_to_save: list[dict[str, Any]] = []
        resolved_nodes: list[dict[str, Any]] = []
        resolved_edges: list[dict[str, Any]] = []

        for rel_path in sorted(all_files):
            full_path = os.path.join(temp_dir, rel_path)
            per_file_limit = max_bytes_for_path(rel_path, max_file_bytes)
            raw_bytes = _read_file_nofollow(temp_real, full_path, per_file_limit)
            if raw_bytes is None:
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
            service_role_key=settings.SUPABASE_SERVICE_ROLE_KEY.get_secret_value(),
        )

        logger.warning("on_failure: marking repo %s as failed — %s", repo_id, _scrub_secrets(error_msg))
        await pg_client.update_repo_status(
            repo_id,
            user_id,
            "failed",
            detailed_status="failed",
            error_message=f"Ingestion failed: {_scrub_secrets(error_msg)[:500]}",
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
        service_role_key=settings.SUPABASE_SERVICE_ROLE_KEY.get_secret_value(),
    )
    server_gh_token = settings.GITHUB_TOKEN.get_secret_value().strip() or None
    effective_token = github_token or server_gh_token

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
                github_token or server_gh_token,
                zip_path,
                is_local,
                settings.SYNC_MAX_FILE_BYTES,
                settings.MAX_ZIP_FILES,
                settings.MAX_ZIP_EXTRACT_BYTES,
                settings.MAX_ZIP_COMPRESSION_RATIO,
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
        safe_err = _scrub_secrets(str(e))
        logger.exception("Ingestion failed for repo %s: %s", repo_id, safe_err)
        _force_remove_dir(os.path.join(tempfile.gettempdir(), f"gitdecode_{repo_id}"))

        async def update_to_failed() -> dict[str, Any]:
            return await pg_client.update_repo_status(
                repo_id, user_id, "failed", detailed_status="failed", error_message=safe_err[:500]
            )

        await step.run("update_status_failed", update_to_failed)
        return {"status": "failed", "error": safe_err[:500], "repo_id": repo_id}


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
