import os
from dataclasses import dataclass, field


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    anthropic_api_key: str = field(default_factory=lambda: os.environ.get("ANTHROPIC_API_KEY", ""))
    supabase_url: str = field(default_factory=lambda: os.environ.get("SUPABASE_URL", "").rstrip("/"))
    supabase_service_key: str = field(default_factory=lambda: os.environ.get("SUPABASE_SERVICE_ROLE_KEY", ""))
    supabase_jwt_secret: str = field(default_factory=lambda: os.environ.get("SUPABASE_JWT_SECRET", ""))
    revenuecat_webhook_auth: str = field(default_factory=lambda: os.environ.get("REVENUECAT_WEBHOOK_AUTH", ""))
    stripe_webhook_secret: str = field(default_factory=lambda: os.environ.get("STRIPE_WEBHOOK_SECRET", ""))
    allowed_origins: list[str] = field(default_factory=lambda: [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()])
    free_daily: int = field(default_factory=lambda: _int("FREE_DAILY_MESSAGES", 15))
    premium_daily: int = field(default_factory=lambda: _int("PREMIUM_DAILY_MESSAGES", 150))
    burst_per_minute: int = field(default_factory=lambda: _int("BURST_PER_MINUTE", 8))
    monthly_budget_usd: float = field(default_factory=lambda: float(os.environ.get("MONTHLY_AI_BUDGET_USD", "50") or 50))
    image_provider: str = field(default_factory=lambda: os.environ.get("IMAGE_PROVIDER", ""))
    premium_images_per_month: int = field(default_factory=lambda: _int("PREMIUM_IMAGES_PER_MONTH", 10))

    @property
    def supabase_enabled(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_key)


def get_settings() -> Settings:
    return Settings()
