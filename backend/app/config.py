import os
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All runtime configuration comes from environment variables (or backend/.env)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    property_name: str = "74, Vrindavan"
    property_city: str = "Ahmedabad"
    # Exact map pin of the farmhouse. Until set, the Nearby page measures from the city centre.
    property_lat: float | None = None
    property_lng: float | None = None
    owner_email: str = "chintankatira@gmail.com"
    public_base_url: str = "http://localhost:5173"

    database_url: str = "sqlite:///./bookings.db"

    smtp_host: str = ""  # empty -> emails are printed to the console
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    mail_from: str = ""

    timezone: str = "Asia/Kolkata"
    max_nights: int = 2
    advance_days: int = 90

    admin_password: str = "change-me"
    booking_rate_limit: str = "10/hour"

    # Owner reminders: nudge about requests waiting this long, and a morning summary (local time).
    scheduler_enabled: bool = True
    reminder_hours: int = 24
    daily_summary_hour: int = 8  # 0-23; set to -1 to turn the daily summary off

    # AI assistant (Claude). "auto" turns it on when an API key is configured.
    ai_assistant: str = "auto"  # auto | on | off
    anthropic_api_key: str = ""
    ai_model: str = "claude-opus-5-5"
    ai_effort: str = "low"
    assistant_rate_limit: str = "30/hour"

    @property
    def assistant_enabled(self) -> bool:
        mode = self.ai_assistant.strip().lower()
        if mode in {"off", "false", "0", "no"}:
            return False
        if mode in {"on", "true", "1", "yes"}:
            return True
        return bool(self.anthropic_api_key or os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))

    @property
    def chat_mode(self) -> str:
        """How the guest chat answers: "ai" (Claude), "basic" (offline helper, no key needed) or "off"."""
        if self.ai_assistant.strip().lower() in {"off", "false", "0", "no"}:
            return "off"
        return "ai" if self.assistant_enabled else "basic"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
