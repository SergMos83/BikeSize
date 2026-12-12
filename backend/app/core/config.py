"""Application configuration loaded from environment variables."""

from pydantic import model_validator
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
    #: Telegram id allowed to run the admin-only `/stats` funnel command. Unset
    #: (0) inherits `ADMIN_CHAT_ID`; when both are 0 the command stays silent.
    ADMIN_TELEGRAM_ID: int = 0
    LLM_API_KEY: str = ""
    BOT_USERNAME: str = "BikeSizeBot"

    # Public HTTPS URLs of the two mini apps launched from the bot keyboards.
    BIKESIZE_WEBAPP_URL: str = "https://bikesizecalc.vercel.app/"
    TIRE_WEBAPP_URL: str = "https://tire-pressure-calc.vercel.app/"

    # Commercial slot defaults. They are seeded into ``commercial_slot_config``
    # once (see ``app.modules.commercial.services.slot_store``); afterwards the
    # DB row is the single source of truth and wins over these values.
    COMMERCIAL_SLOT_IS_ACTIVE: bool = True
    COMMERCIAL_SLOT_MODE: str = "b2b_pitch"
    COMMERCIAL_SLOT_BUTTON_TEXT: str = ""
    COMMERCIAL_SLOT_URL_TEMPLATE: str = ""
    COMMERCIAL_SLOT_ERID_LABEL: str = ""

    @model_validator(mode="after")
    def _inherit_admin_telegram_id(self) -> "Settings":
        """`ADMIN_TELEGRAM_ID` defaults to the author id from `ADMIN_CHAT_ID`."""
        if self.ADMIN_TELEGRAM_ID <= 0:
            self.ADMIN_TELEGRAM_ID = self.ADMIN_CHAT_ID
        return self


settings = Settings()
