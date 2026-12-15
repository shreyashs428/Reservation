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

    # AI assistant. "auto" turns it on when an API key is configured.
    ai_assistant: str = "auto"  # auto | on | off
    # Which model provider answers: "auto" uses Claude when Anthropic credentials are set,
    # else Google Gemini when GEMINI_API_KEY is set. "claude" or "gemini" forces one.
    ai_provider: str = "auto"  # auto | claude | gemini
    anthropic_api_key: str = ""
    ai_model: str = "claude-opus-5-5"
    ai_effort: str = "low"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash"
    assistant_rate_limit: str = "30/hour"

    @property
    def has_claude_credentials(self) -> bool:
        return bool(self.anthropic_api_key or os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))

    @property
    def has_gemini_key(self) -> bool:
        return bool(self.gemini_api_key.strip())

    @property
    def provider(self) -> str | None:
        """"claude", "gemini", or None when no provider is configured."""
        choice = self.ai_provider.strip().lower()
        if choice in {"claude", "anthropic"}:
            return "claude"
        if choice in {"gemini", "google"}:
            return "gemini"
        if self.has_claude_credentials:
            return "claude"
        if self.has_gemini_key:
            return "gemini"
        return None

    @property
    def assistant_enabled(self) -> bool:
        mode = self.ai_assistant.strip().lower()
        if mode in {"off", "false", "0", "no"}:
            return False
        if mode in {"on", "true", "1", "yes"}:
            return True
        choice = self.ai_provider.strip().lower()
        if choice in {"gemini", "google"}:
            return self.has_gemini_key
        if choice in {"claude", "anthropic"}:
            return self.has_claude_credentials
        return self.provider is not None

    @property
    def chat_mode(self) -> str:
        """How the guest chat answers: "ai" (Claude or Gemini), "basic" (offline helper, no key needed) or "off"."""
        if self.ai_assistant.strip().lower() in {"off", "false", "0", "no"}:
            return "off"
        return "ai" if self.assistant_enabled else "basic"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
