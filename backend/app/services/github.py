"""
GitDecode — Async GitHub REST Client (Incremental Sync)
=======================================================
Uses GitHub's Commits, Compare, and Blobs REST APIs to fetch ONLY files that
changed since ``last_synced_commit`` without re-cloning already-indexed repos.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import logging
import os
from dataclasses import dataclass
from typing import Any

import httpx

from app.services.github_access import GITHUB_API_BASE

logger = logging.getLogger(__name__)

BINARY_EXTENSIONS = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".tiff", ".bmp", ".svgz",
    ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
    ".zip", ".tar", ".gz", ".rar", ".7z", ".bz2", ".xz",
    ".mp3", ".mp4", ".avi", ".mkv", ".mov", ".wav", ".flac", ".ogg",
    ".exe", ".dll", ".so", ".bin", ".o", ".a", ".lib", ".out", ".app", ".dmg",
    ".woff", ".woff2", ".ttf", ".otf", ".eot",
    ".db", ".sqlite", ".sqlite3",
    ".pyc", ".pyd", ".pyo", ".class", ".jar", ".war",
}

IGNORED_DIR_PARTS = {
    ".git", ".hg", ".svn",
    "node_modules", ".next", ".nuxt", ".output", ".turbo", ".cache",
    ".venv", "venv", "env", "__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache",
    "dist", "build", "out", "target", "coverage", ".idea", ".vscode",
    "vendor",
}

IGNORED_FILENAMES = {
    "package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "bun.lockb",
    "bun.lock",
    "poetry.lock",
    "pipfile.lock",
    "uv.lock",
    "cargo.lock",
    "composer.lock",
    "gemfile.lock",
    "go.sum",
    ".ds_store",
    "thumbs.db",
}

DEFAULT_MAX_FILE_BYTES = 1_048_576  # 1 MB
NOTEBOOK_MAX_FILE_BYTES = 25 * 1024 * 1024  # 25 MB


def max_bytes_for_path(path: str, max_file_bytes: int = DEFAULT_MAX_FILE_BYTES) -> int:
    """Return the maximum indexable file size for a given path (.ipynb allows 25 MB)."""
    ext = os.path.splitext(path)[1].lower()
    return NOTEBOOK_MAX_FILE_BYTES if ext == ".ipynb" else max_file_bytes


def git_blob_sha(content: bytes) -> str:
    """Compute the exact Git object SHA-1 blob hash for raw file bytes."""
    header = f"blob {len(content)}\0".encode("ascii")
    return hashlib.sha1(header + content).hexdigest()


def should_index_path(
    path: str,
    size: int | None = None,
    max_file_bytes: int = DEFAULT_MAX_FILE_BYTES,
) -> bool:
    """Return True if a repository file path should be indexed."""
    if not path:
        return False
    norm = path.replace("\\", "/").strip("/")
    if not norm:
        return False

    parts = norm.split("/")
    for part in parts[:-1]:
        if part.lower() in IGNORED_DIR_PARTS:
            return False

    filename_lower = parts[-1].lower()
    if filename_lower in IGNORED_FILENAMES:
        return False
    if filename_lower.endswith((".min.js", ".min.css", ".map")):
        return False

    ext = os.path.splitext(filename_lower)[1]
    if ext in BINARY_EXTENSIONS:
        return False

    if size is not None and size > max_bytes_for_path(norm, max_file_bytes):
        return False

    return True


def decode_blob_base64(encoded: str) -> str | None:
    """Decode GitHub base64 blob content to UTF-8 text; return None for binary content."""
    if not encoded:
        return ""
    try:
        raw = base64.b64decode(encoded, validate=False)
    except Exception:
        return None
    if not raw:
        return ""
    if b"\x00" in raw[:4096]:
        return None
    return raw.decode("utf-8", errors="ignore").replace("\x00", "")


@dataclass(frozen=True)
class CommitInfo:
    sha: str
    branch: str
    message: str
    subject: str
    author_name: str | None = None
    author_login: str | None = None
    committed_at: str | None = None
    html_url: str | None = None

    def to_meta(self) -> dict[str, Any]:
        return {
            "sha": self.sha,
            "branch": self.branch,
            "message": self.message,
            "subject": self.subject,
            "author_name": self.author_name,
            "author_login": self.author_login,
            "committed_at": self.committed_at,
            "html_url": self.html_url,
        }


@dataclass(frozen=True)
class CompareFileChange:
    """A single file entry returned by GitHub's Compare API."""

    path: str
    status: str  # "added" | "modified" | "removed" | "renamed" | "copied" | "changed"
    sha: str | None = None
    previous_path: str | None = None


@dataclass(frozen=True)
class CompareResult:
    files: list[CompareFileChange]
    status: str  # "ahead" | "identical" | "behind" | "diverged"
    truncated: bool = False  # True when GitHub hits its 300-file Compare API cap


class GitHubAPIError(RuntimeError):
    """Raised when a GitHub API request fails."""

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


class GitHubClient:
    """Async GitHub REST client for commit checking, comparing commits, and fetching blobs."""

    def __init__(
        self,
        token: str | None = None,
        timeout: float = 30.0,
        max_retries: int = 3,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self._token = (token or "").strip() or None
        self._timeout = timeout
        self._max_retries = max_retries
        self._external_client = client
        self._client: httpx.AsyncClient | None = client

    def _headers(self) -> dict[str, str]:
        headers = {
            "Accept": "application/vnd.github+json",
            "User-Agent": "GitDecode-Incremental-Sync",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        if self._token:
            headers["Authorization"] = f"Bearer {self._token}"
        return headers

    async def __aenter__(self) -> "GitHubClient":
        if self._client is None:
            self._client = httpx.AsyncClient(
                base_url=GITHUB_API_BASE,
                headers=self._headers(),
                timeout=self._timeout,
            )
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        if self._client is not None and self._external_client is None:
            await self._client.aclose()
            self._client = None

    async def _request_json(self, path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        if self._client is None:
            raise RuntimeError("GitHubClient must be used inside an 'async with' block.")

        last_error: Exception | None = None
        for attempt in range(self._max_retries):
            try:
                res = await self._client.get(path, params=params, headers=self._headers())
            except httpx.HTTPError as exc:
                last_error = exc
                if attempt < self._max_retries - 1:
                    await asyncio.sleep(0.5 * (2 ** attempt))
                    continue
                raise GitHubAPIError(f"GitHub network error for {path}: {exc}") from exc

            if res.status_code == 200:
                return res.json()

            is_rate_limit = res.status_code == 429 or (
                res.status_code == 403 and res.headers.get("Retry-After")
            )
            is_transient = res.status_code in (500, 502, 503, 504)
            if (is_rate_limit or is_transient) and attempt < self._max_retries - 1:
                retry_after = res.headers.get("Retry-After")
                delay = float(retry_after) if retry_after and retry_after.isdigit() else (1.0 * (2 ** attempt))
                await asyncio.sleep(min(delay, 15.0))
                continue

            if res.status_code == 403 and res.headers.get("X-RateLimit-Remaining") == "0":
                raise GitHubAPIError(
                    "GitHub API rate limit exhausted. Configure GITHUB_TOKEN for higher limits.",
                    status_code=403,
                )

            raise GitHubAPIError(
                f"GitHub API {res.status_code} for {path}: {res.text[:200]}",
                status_code=res.status_code,
            )

        raise GitHubAPIError(f"GitHub API request failed for {path}: {last_error}")

    async def get_branch_head(self, owner: str, repo: str, branch: str = "main") -> CommitInfo:
        """Fetch latest commit metadata for ``branch`` (falling back to default branch on 404)."""
        resolved_branch = branch
        try:
            data = await self._request_json(f"/repos/{owner}/{repo}/commits/{branch}")
        except GitHubAPIError as exc:
            if exc.status_code not in (404, 422):
                raise
            repo_meta = await self._request_json(f"/repos/{owner}/{repo}")
            resolved_branch = repo_meta.get("default_branch") or "main"
            logger.info(
                "Branch '%s' not found on %s/%s; falling back to default branch '%s'.",
                branch, owner, repo, resolved_branch,
            )
            data = await self._request_json(f"/repos/{owner}/{repo}/commits/{resolved_branch}")

        commit_obj = data.get("commit") or {}
        author_obj = commit_obj.get("author") or {}
        gh_author = data.get("author") or {}
        full_message = (commit_obj.get("message") or "").strip()
        subject = full_message.splitlines()[0].strip() if full_message else ""

        return CommitInfo(
            sha=data["sha"],
            branch=resolved_branch,
            message=full_message,
            subject=subject,
            author_name=author_obj.get("name"),
            author_login=gh_author.get("login"),
            committed_at=author_obj.get("date"),
            html_url=data.get("html_url"),
        )

    async def compare_commits(
        self,
        owner: str,
        repo: str,
        base_sha: str,
        head_sha: str,
    ) -> CompareResult:
        """Return the exact changed files between ``base_sha`` and ``head_sha``."""
        data = await self._request_json(f"/repos/{owner}/{repo}/compare/{base_sha}...{head_sha}")
        raw_files = data.get("files") or []
        changes: list[CompareFileChange] = []
        for item in raw_files:
            filename = item.get("filename")
            status = item.get("status")
            if not filename or not status:
                continue
            changes.append(
                CompareFileChange(
                    path=filename,
                    status=status,
                    sha=item.get("sha"),
                    previous_path=item.get("previous_filename"),
                )
            )
        # GitHub Compare API returns at most 300 files
        truncated = len(raw_files) >= 300
        return CompareResult(
            files=changes,
            status=data.get("status", "ahead"),
            truncated=truncated,
        )

    async def fetch_blob_text(self, owner: str, repo: str, blob_sha: str) -> str | None:
        """Fetch a single blob by SHA and decode from base64 to UTF-8 text."""
        data = await self._request_json(f"/repos/{owner}/{repo}/git/blobs/{blob_sha}")
        encoding = data.get("encoding", "base64")
        raw_content = data.get("content", "")
        if encoding == "base64":
            return decode_blob_base64(raw_content)
        if encoding == "utf-8":
            return raw_content.replace("\x00", "")
        return None

    async def fetch_blobs_parallel(
        self,
        owner: str,
        repo: str,
        items: list[tuple[str, str]],
        concurrency: int = 10,
    ) -> dict[str, str]:
        """Concurrently fetch unique blobs for ``[(file_path, blob_sha), ...]``.

        Deduplicates requests by ``blob_sha`` so copied/renamed identical files
        are fetched only once. Returns ``{file_path: decoded_text}``.
        """
        if not items:
            return {}

        sem = asyncio.Semaphore(max(1, concurrency))
        unique_shas = list({sha for _, sha in items if sha})
        sha_to_text: dict[str, str | None] = {}

        async def _load_sha(sha: str) -> None:
            async with sem:
                sha_to_text[sha] = await self.fetch_blob_text(owner, repo, sha)

        await asyncio.gather(*(_load_sha(sha) for sha in unique_shas))

        result: dict[str, str] = {}
        for path, sha in items:
            decoded = sha_to_text.get(sha)
            if decoded is not None:
                result[path] = decoded
        return result
