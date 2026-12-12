from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from environment variables or a local `.env` file (never committed)."""

    model_config = SettingsConfigDict(env_file=".env", env_prefix="PITAKA_", extra="ignore")

    # e.g. postgresql+psycopg://postgres:<password>@localhost:5432/pitaka
    database_url: str


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # values come from the environment
