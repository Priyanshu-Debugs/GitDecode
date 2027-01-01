"""Unit tests for hybrid clone-once + GitHub Compare incremental sync."""

from __future__ import annotations

import base64
import hashlib
import hmac
import os
from typing import Any

os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_ANON_KEY", "test-anon-key")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
os.environ.setdefault("SUPABASE_JWT_SECRET", "test-jwt-secret")
os.environ.setdefault("ADMIN_PASSWORD", "test-admin-password")

import httpx
import pytest

from app.api.routes.webhooks import verify_github_signature
from app.services.github import (
    DEFAULT_MAX_FILE_BYTES,
    GitHubAPIError,
    GitHubClient,
    NOTEBOOK_MAX_FILE_BYTES,
    git_blob_sha,
    max_bytes_for_path,
    should_index_path,
)
from app.services.ingestion import run_incremental_github_sync


def _b64(text: str) -> str:
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


class FakePGClient:
    def __init__(self) -> None:
        self.repo: dict[str, Any] = {
            "id": "repo-1",
            "user_id": "user-1",
            "github_url": "https://github.com/acme/demo",
            "branch": "main",
            "status": "completed",
            "last_synced_commit": "aaa1111",
            "last_synced_commit_msg": "Initial commit",
            "last_commit_changed_files": ["app/main.py", "app/legacy.py"],
            "last_commit_meta": None,
        }
        # Simulate a legacy already-indexed repo whose checksums used Python hash()
        self.files: dict[str, dict[str, Any]] = {
            "app/main.py": {
                "file_path": "app/main.py",
                "language": "python",
                "content": "def run():\n    return 1\n",
                "checksum": "123456789012345",
            },
            "app/legacy.py": {
                "file_path": "app/legacy.py",
                "language": "python",
                "content": "def keep_me():\n    return 42\n",
                "checksum": "-987654321098765",
            },
            "app/old_name.py": {
                "file_path": "app/old_name.py",
                "language": "python",
                "content": "def renamed_fn():\n    return 'hi'\n",
                "checksum": "555555555",
            },
            "app/to_delete.py": {
                "file_path": "app/to_delete.py",
                "language": "python",
                "content": "def gone():\n    pass\n",
                "checksum": "444444444",
            },
        }
        self.graph: dict[str, Any] = {
            "graph_data": {
                "nodes": [
                    {"id": "app/main.py", "label": "main.py", "type": "file", "language": "python", "symbols": [{"type": "function", "name": "run"}]},
                    {"id": "app/legacy.py", "label": "legacy.py", "type": "file", "language": "python", "symbols": [{"type": "function", "name": "keep_me"}]},
                    {"id": "app/old_name.py", "label": "old_name.py", "type": "file", "language": "python", "symbols": [{"type": "function", "name": "renamed_fn"}]},
                    {"id": "app/to_delete.py", "label": "to_delete.py", "type": "file", "language": "python", "symbols": [{"type": "function", "name": "gone"}]},
                ],
                "edges": [
                    {"source": "app/main.py", "target": "app/to_delete.py", "type": "IMPORTS"},
                    {"source": "app/legacy.py", "target": "app/legacy.py", "type": "IMPORTS"},
                ],
            },
            "stats": {"files_count": 4, "classes_count": 0, "functions_count": 4, "languages": {"python": 4}},
        }
        self.upserted_paths: list[str] = []
        self.deleted_paths: list[str] = []

    async def get_repo(self, repo_id: str, user_id: str) -> dict[str, Any]:
        return dict(self.repo)

    async def get_all_repo_file_paths(self, repo_id: str, user_id: str) -> list[dict[str, Any]]:
        return [{"file_path": fp, "language": row["language"]} for fp, row in self.files.items()]

    async def get_repo_graph(self, repo_id: str, user_id: str) -> dict[str, Any]:
        return self.graph

    async def upsert_repo_files(self, files: list[dict[str, Any]]) -> list[dict[str, Any]]:
        for f in files:
            self.upserted_paths.append(f["file_path"])
            self.files[f["file_path"]] = dict(f)
        return files

    async def delete_repo_files_by_paths(self, repo_id: str, user_id: str, file_paths: list[str]) -> None:
        self.deleted_paths.extend(file_paths)
        for fp in file_paths:
            self.files.pop(fp, None)

    async def save_repo_graph(self, repo_id: str, user_id: str, graph_data: dict[str, Any], stats: dict[str, Any]) -> dict[str, Any]:
        self.graph = {"graph_data": graph_data, "stats": stats}
        return self.graph

    async def update_repo_sync_commit(
        self,
        repo_id: str,
        user_id: str,
        commit_sha: str,
        commit_msg: str | None = None,
        changed_files: list[str] | None = None,
        commit_meta: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        self.repo["last_synced_commit"] = commit_sha
        if commit_msg is not None:
            self.repo["last_synced_commit_msg"] = commit_msg
        if changed_files is not None:
            self.repo["last_commit_changed_files"] = list(changed_files)
        if commit_meta is not None:
            self.repo["last_commit_meta"] = dict(commit_meta)
        return dict(self.repo)


def test_git_blob_sha_matches_git_spec() -> None:
    data = b"hello world\n"
    expected = hashlib.sha1(b"blob 12\x00hello world\n").hexdigest()
    assert git_blob_sha(data) == expected


def test_should_index_path_filters_noise() -> None:
    assert should_index_path("backend/app/main.py", size=100) is True
    assert should_index_path("node_modules/pkg/index.js", size=100) is False
    assert should_index_path("package-lock.json", size=100) is False
    assert should_index_path("assets/logo.png", size=100) is False
    assert should_index_path("medium.py", size=800_000) is True
    assert should_index_path("big.py", size=DEFAULT_MAX_FILE_BYTES + 1) is False
    assert should_index_path("notebooks/demo.ipynb", size=5_000_000) is True
    assert should_index_path("notebooks/huge.ipynb", size=NOTEBOOK_MAX_FILE_BYTES + 1) is False
    assert max_bytes_for_path("app/main.py") == 1_048_576
    assert max_bytes_for_path("analysis/run.ipynb") == 25 * 1024 * 1024


def test_verify_github_signature() -> None:
    secret = "webhook-secret"
    body = b'{"ref":"refs/heads/main"}'
    sig = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    assert verify_github_signature(body, sig, secret) is True
    assert verify_github_signature(body, "sha256=bad", secret) is False
    assert verify_github_signature(body, None, secret) is False


@pytest.mark.asyncio
async def test_noop_sync_skips_compare_and_preserves_changed_files() -> None:
    pg = FakePGClient()
    requests: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        requests.append(req.url.path)
        return httpx.Response(200, json={
            "sha": "aaa1111",
            "commit": {"message": "Initial commit", "author": {"name": "Alice", "date": "2027-01-01T00:00:00Z"}},
            "author": {"login": "alice"},
        })

    changed_calls = 0

    async def on_changed() -> None:
        nonlocal changed_calls
        changed_calls += 1

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(base_url="https://api.github.com", transport=transport) as http:
        async with GitHubClient(token="ghp_test", client=http) as gh:
            res = await run_incremental_github_sync(
                pg_client=pg,
                github_client=gh,
                repo_id="repo-1",
                user_id="user-1",
                repo_url="https://github.com/acme/demo",
                branch="main",
                last_synced_commit="aaa1111",
                on_content_changed=on_changed,
            )

    assert res.mode == "noop"
    assert requests == ["/repos/acme/demo/commits/main"]
    assert changed_calls == 0
    assert pg.upserted_paths == []
    assert pg.deleted_paths == []
    assert pg.repo["last_commit_changed_files"] == ["app/main.py", "app/legacy.py"]


@pytest.mark.asyncio
async def test_incremental_compare_ignores_untouched_legacy_files() -> None:
    pg = FakePGClient()
    requests: list[str] = []
    blobs = {
        "sha-main-2": "from app.service import exec_job\n\ndef run():\n    return exec_job()\n",
        "sha-svc-1": "from app.new_name import renamed_fn\n\ndef exec_job():\n    return renamed_fn()\n",
        "sha-ren-1": "def renamed_fn():\n    return 'hi'\n",
    }

    def handler(req: httpx.Request) -> httpx.Response:
        path = req.url.path
        requests.append(path)
        if path == "/repos/acme/demo/commits/main":
            return httpx.Response(200, json={
                "sha": "bbb2222",
                "commit": {"message": "Add service, rename, delete", "author": {"name": "Alice", "date": "2027-01-01T01:00:00Z"}},
                "author": {"login": "alice"},
            })
        if path == "/repos/acme/demo/compare/aaa1111...bbb2222":
            return httpx.Response(200, json={
                "status": "ahead",
                "files": [
                    {"filename": "app/main.py", "status": "modified", "sha": "sha-main-2"},
                    {"filename": "app/service.py", "status": "added", "sha": "sha-svc-1"},
                    {"filename": "app/new_name.py", "status": "renamed", "previous_filename": "app/old_name.py", "sha": "sha-ren-1"},
                    {"filename": "app/to_delete.py", "status": "removed"},
                    {"filename": "package-lock.json", "status": "modified", "sha": "sha-lock"},
                ],
            })
        if path.startswith("/repos/acme/demo/git/blobs/"):
            sha = path.rsplit("/", 1)[-1]
            return httpx.Response(200, json={"encoding": "base64", "content": _b64(blobs[sha])})
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(base_url="https://api.github.com", transport=transport) as http:
        async with GitHubClient(token="ghp_test", client=http) as gh:
            res = await run_incremental_github_sync(
                pg_client=pg,
                github_client=gh,
                repo_id="repo-1",
                user_id="user-1",
                repo_url="https://github.com/acme/demo",
                branch="main",
                last_synced_commit="aaa1111",
            )

    assert res.mode == "incremental"
    assert res.added_count == 2  # service.py + new_name.py
    assert res.modified_count == 1  # main.py
    assert res.deleted_count == 2  # old_name.py + to_delete.py

    # legacy.py (with old hash() checksum) MUST NOT be touched or fetched!
    assert "app/legacy.py" not in pg.upserted_paths
    assert pg.files["app/legacy.py"]["checksum"] == "-987654321098765"
    assert sorted(pg.upserted_paths) == ["app/main.py", "app/new_name.py", "app/service.py"]
    assert sorted(pg.deleted_paths) == ["app/old_name.py", "app/to_delete.py"]

    # Cross-imports between newly added service.py -> new_name.py resolved cleanly
    edges = pg.graph["graph_data"]["edges"]
    assert {"source": "app/service.py", "target": "app/new_name.py", "type": "IMPORTS"} in edges
    assert {"source": "app/main.py", "target": "app/service.py", "type": "IMPORTS"} in edges
    # Old edge from main.py -> to_delete.py removed
    assert {"source": "app/main.py", "target": "app/to_delete.py", "type": "IMPORTS"} not in edges

    assert pg.graph["stats"]["files_count"] == 4
    assert pg.repo["last_synced_commit"] == "bbb2222"


@pytest.mark.asyncio
async def test_compare_404_force_push_requests_full_clone() -> None:
    pg = FakePGClient()

    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/repos/acme/demo/commits/main":
            return httpx.Response(200, json={"sha": "ddd4444", "commit": {"message": "Force pushed"}})
        if req.url.path.startswith("/repos/acme/demo/compare/"):
            return httpx.Response(404, json={"message": "Not Found"})
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(base_url="https://api.github.com", transport=transport) as http:
        async with GitHubClient(token="ghp_test", client=http) as gh:
            res = await run_incremental_github_sync(
                pg_client=pg,
                github_client=gh,
                repo_id="repo-1",
                user_id="user-1",
                repo_url="https://github.com/acme/demo",
                branch="main",
                last_synced_commit="aaa1111",
            )

    assert res.mode == "needs_full_clone"
    assert res.reason == "compare_unavailable_404"
    assert pg.repo["last_synced_commit"] == "aaa1111"


@pytest.mark.asyncio
async def test_blob_failure_does_not_advance_commit_sha() -> None:
    pg = FakePGClient()

    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/repos/acme/demo/commits/main":
            return httpx.Response(200, json={"sha": "eee5555", "commit": {"message": "Broken blob"}})
        if req.url.path.startswith("/repos/acme/demo/compare/"):
            return httpx.Response(200, json={
                "status": "ahead",
                "files": [{"filename": "app/main.py", "status": "modified", "sha": "sha-fail"}],
            })
        return httpx.Response(500, json={"message": "server error"})

    transport = httpx.MockTransport(handler)
    with pytest.raises(GitHubAPIError):
        async with httpx.AsyncClient(base_url="https://api.github.com", transport=transport) as http:
            async with GitHubClient(token="ghp_test", max_retries=1, client=http) as gh:
                await run_incremental_github_sync(
                    pg_client=pg,
                    github_client=gh,
                    repo_id="repo-1",
                    user_id="user-1",
                    repo_url="https://github.com/acme/demo",
                    branch="main",
                    last_synced_commit="aaa1111",
                )

    assert pg.repo["last_synced_commit"] == "aaa1111"


@pytest.mark.asyncio
async def test_cache_or_diagram_failure_keeps_commit_sha_and_completes() -> None:
    pg = FakePGClient()
    observed_sha_in_callback: list[str | None] = []

    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/repos/acme/demo/commits/main":
            return httpx.Response(200, json={"sha": "fff6666", "commit": {"message": "Update main"}})
        if req.url.path.startswith("/repos/acme/demo/compare/"):
            return httpx.Response(200, json={
                "status": "ahead",
                "files": [{"filename": "app/main.py", "status": "modified", "sha": "sha-main-3"}],
            })
        if req.url.path.endswith("/sha-main-3"):
            return httpx.Response(200, json={"encoding": "base64", "content": _b64("def run():\n    return 99\n")})
        return httpx.Response(404)

    async def failing_on_changed() -> None:
        observed_sha_in_callback.append(pg.repo["last_synced_commit"])
        raise RuntimeError("429 Too Many Requests")

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(base_url="https://api.github.com", transport=transport) as http:
        async with GitHubClient(token="ghp_test", client=http) as gh:
            res = await run_incremental_github_sync(
                pg_client=pg,
                github_client=gh,
                repo_id="repo-1",
                user_id="user-1",
                repo_url="https://github.com/acme/demo",
                branch="main",
                last_synced_commit="aaa1111",
                on_content_changed=failing_on_changed,
            )

    assert res.mode == "incremental"
    assert res.saved_files == 1
    assert observed_sha_in_callback == ["fff6666"]
    assert pg.repo["last_synced_commit"] == "fff6666"
