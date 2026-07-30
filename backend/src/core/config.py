from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

from backend.domain.enums import LLMProviderName, STTProviderName, TTSProviderName


def _env_file() -> Path:
    """Resolve .env next to pyproject.toml regardless of install layout."""
    for start in (Path(__file__).resolve().parent, Path.cwd()):
        for parent in (start, *start.parents):
            if (parent / "pyproject.toml").exists():
                return parent / ".env"
    return Path.cwd() / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_env_file(),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    livekit_url: str = ""
    livekit_api_key: str = ""
    livekit_api_secret: str = ""

    deepgram_api_key: str = ""
    gemini_api_key: str = ""
    cartesia_api_key: str = ""

    stt_provider: STTProviderName = STTProviderName.DEEPGRAM
    llm_provider: LLMProviderName = LLMProviderName.GEMINI
    tts_provider: TTSProviderName = TTSProviderName.CARTESIA

    deepgram_model: str = "nova-3"
    gemini_model: str = "gemini-2.5-flash"
    cartesia_model: str = "sonic-3"
    cartesia_voice_id: str = "f786b574-daa5-4673-aa0c-cbe3e8534c02"

    agent_instructions: str = (
        "You are a friendly, concise voice assistant. "
        "Keep replies short for spoken conversation."
    )

    cors_origins: str = "http://localhost:3000"


@lru_cache
def get_settings() -> Settings:
    return Settings()
