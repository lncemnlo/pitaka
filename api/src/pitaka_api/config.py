from functools import lru_cache

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from environment variables or a local `.env` file (never committed)."""

    model_config = SettingsConfigDict(env_file=".env", env_prefix="PITAKA_", extra="ignore")

    # e.g. postgresql+psycopg://postgres:<password>@localhost:5432/pitaka
    database_url: str
    # Signs the access tokens. SecretStr keeps it out of logs and error messages.
    jwt_secret: SecretStr = Field(min_length=32)
    access_token_minutes: int = 15
    refresh_token_days: int = 30


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # values come from the environment
