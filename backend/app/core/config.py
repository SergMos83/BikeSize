"""Application configuration loaded from environment variables."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings. Zero-config SQLite default for local development."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    DATABASE_URL: str = "sqlite+aiosqlite:///./velogarage.db"
    BOT_TOKEN: str = ""
    ADMIN_CHAT_ID: int = 0
    LLM_API_KEY: str = ""


settings = Settings()
