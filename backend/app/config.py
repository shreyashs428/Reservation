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
    # When guests are expected to arrive on the first day and leave on the last day.
    # Shown under the calendar, on the booking-done page and in emails. Change them here or in .env.
    expected_arrival_time: str = "12:00 PM"
    expected_departure_time: str = "11:00 AM"

    admin_password: str = "change-me"
    booking_rate_limit: str = "10/hour"

    # Owner reminders: nudge about requests waiting this long, and a morning summary (local time).
    scheduler_enabled: bool = True
    reminder_hours: int = 24
    daily_summary_hour: int = 8  # 0-23; set to -1 to turn the daily summary off

    # AI assistant. "auto" turns it on when an API key is configured.
    ai_assistant: str = "auto"  # auto | on | off
    # Which model provider answers first. "auto" tries Claude when Anthropic credentials are set,
    # then Groq when GROQ_API_KEY is set, then Google Gemini when GEMINI_API_KEY is set.
    # "claude", "groq" or "gemini" puts that one first. A busy provider falls back to the next one.
    ai_provider: str = "auto"  # auto | claude | groq | gemini
    anthropic_api_key: str = ""
    ai_model: str = "claude-opus-5-5"
    ai_effort: str = "low"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash"
    # Extra tries when Groq or Gemini answers "busy" (HTTP 429/5xx) before moving to the next provider.
    ai_retries: int = 2
    assistant_rate_limit: str = "30/hour"

    @property
    def has_claude_credentials(self) -> bool:
        return bool(self.anthropic_api_key or os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))

    @property
    def has_gemini_key(self) -> bool:
        return bool(self.gemini_api_key.strip())

    @property
    def has_groq_key(self) -> bool:
        return bool(self.groq_api_key.strip())

    def _forced(self) -> str | None:
        choice = self.ai_provider.strip().lower()
        return {"claude": "claude", "anthropic": "claude", "groq": "groq", "gemini": "gemini", "google": "gemini"}.get(choice)

    def _has(self, name: str) -> bool:
        return {"claude": self.has_claude_credentials, "groq": self.has_groq_key, "gemini": self.has_gemini_key}[name]

    @property
    def providers(self) -> list[str]:
        """The providers to try, in order: a forced one first, then every other configured one."""
        order = [p for p in ("claude", "groq", "gemini") if self._has(p)]
        forced = self._forced()
        if forced:
            order = [forced] + [p for p in order if p != forced]
        if not order and self.ai_assistant.strip().lower() in {"on", "true", "1", "yes"}:
            order = ["claude"]  # switched on by hand: Claude may still find an `ant auth login` profile
        return order

    @property
    def provider(self) -> str | None:
        """The first provider tried: "claude", "groq", "gemini", or None when none is configured."""
        order = self.providers
        return order[0] if order else None

    @property
    def assistant_enabled(self) -> bool:
        mode = self.ai_assistant.strip().lower()
        if mode in {"off", "false", "0", "no"}:
            return False
        if mode in {"on", "true", "1", "yes"}:
            return True
        return any(self._has(p) for p in self.providers)

    @property
    def chat_mode(self) -> str:
        """How the guest chat answers: "ai" (Claude, Groq or Gemini), "basic" (offline helper, no key needed) or "off"."""
        if self.ai_assistant.strip().lower() in {"off", "false", "0", "no"}:
            return "off"
        return "ai" if self.assistant_enabled else "basic"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
