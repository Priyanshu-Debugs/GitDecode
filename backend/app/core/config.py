"""
GitDecode — Centralized Configuration
====================================
All application settings loaded from environment variables via pydantic-settings.
Secrets use SecretStr to prevent accidental logging/serialization.
"""

from functools import lru_cache

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


_PLACEHOLDER_SECRETS = {
    "",
    "your-jwt-secret-string",
    "admin-jwt-secret-changeme",
    "changeme",
    "secret",
    "placeholder",
}


class Settings(BaseSettings):
    """Application settings populated from environment variables.

    Required env vars (no defaults):
        SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
        ADMIN_PASSWORD, ADMIN_JWT_SECRET

    All secrets are wrapped in SecretStr — call `.get_secret_value()` to read.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # ── Application ──────────────────────────────────────────────────────
    INNGEST_APP_ID: str = "gitdecode"
    PROJECT_NAME: str = "GitDecode"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = False
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    TRUST_PROXY_HEADERS: bool = False

    # ── Supabase / PostgreSQL ────────────────────────────────────────────
    SUPABASE_URL: str
    SUPABASE_ANON_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: SecretStr
    # Optional legacy HS256 secret; modern Supabase projects verify ES256/RS256 via JWKS automatically.
    SUPABASE_JWT_SECRET: SecretStr = SecretStr("")
    # Override only if your JWKS endpoint differs from {SUPABASE_URL}/auth/v1/.well-known/jwks.json
    SUPABASE_JWKS_URL: str = ""

    # ── Gemini Context Cache settings ──────────────────────────────────────
    GEMINI_CONTEXT_MODEL: str = "gemini-3.5-flash-lite"

    # ── GitHub Incremental Sync & Webhooks ─────────────────────────────────
    GITHUB_TOKEN: SecretStr = SecretStr("")
    GITHUB_WEBHOOK_SECRET: SecretStr = SecretStr("")
    SYNC_MAX_FILE_BYTES: int = 1_048_576  # 1 MB (notebooks allow up to 25 MB)
    SYNC_BLOB_CONCURRENCY: int = 10

    # ── Local ZIP Upload Safety Limits ─────────────────────────────────────
    MAX_UPLOAD_ZIP_BYTES: int = 50 * 1024 * 1024      # 50 MB compressed upload
    MAX_ZIP_EXTRACT_BYTES: int = 200 * 1024 * 1024    # 200 MB uncompressed total
    MAX_ZIP_FILES: int = 5_000                        # Maximum entries in archive
    MAX_ZIP_COMPRESSION_RATIO: float = 100.0          # Anti zip-bomb ratio cap

    # ── Plan Limits ──────────────────────────────────────────────────────
    # Free tier
    FREE_DAILY_MSG_LIMIT: int = 3
    FREE_MONTHLY_MSG_LIMIT: int = 15
    FREE_REPO_LIMIT: int = 2
    FREE_MONTHLY_REPORT_LIMIT: int = 2

    # Pro tier (with safety ceilings)
    PRO_DAILY_MSG_LIMIT: int = 1000
    PRO_MONTHLY_MSG_LIMIT: int = 5000
    PRO_REPO_LIMIT: int = 999999
    PRO_MONTHLY_REPORT_LIMIT: int = 999999

    # Comma-separated valid promo codes for Pro requests (set in env; empty disables coupon intake)
    PRO_COUPON_CODES: str = ""

    # ── Admin Panel ──────────────────────────────────────────────────────
    ADMIN_PASSWORD: SecretStr
    ADMIN_JWT_SECRET: SecretStr
    ADMIN_COOKIE_NAME: str = "gitdecode_admin_session"

    # ── Email (SMTP) ────────────────────────────────────────────────────
    ADMIN_EMAIL_ADDRESS: str = ""
    ADMIN_EMAIL_PASSWORD: SecretStr = SecretStr("")
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587

    # ── Validators ───────────────────────────────────────────────────────
    @field_validator("ADMIN_JWT_SECRET")
    @classmethod
    def validate_admin_jwt_secret(cls, v: SecretStr) -> SecretStr:
        raw = v.get_secret_value().strip()
        if raw.lower() in _PLACEHOLDER_SECRETS or len(raw) < 16:
            raise ValueError(
                "ADMIN_JWT_SECRET must be set to a strong, non-placeholder secret (at least 16 characters)."
            )
        return v

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: str | list[str]) -> list[str]:
        """Accept a JSON-encoded string *or* an already-parsed list."""
        if isinstance(v, str):
            import json

            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return [str(origin) for origin in parsed]
            except (json.JSONDecodeError, TypeError):
                # Treat as a single origin
                return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached singleton Settings instance.

    Using ``@lru_cache`` ensures the .env file is read exactly once and the
    same ``Settings`` object is reused across the entire application.
    """
    return Settings()  # type: ignore[call-arg]

settings = get_settings()
