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

    # --- STT: Deepgram nova-3 ---
    # "multi" enables Hindi/English code-switching (Hinglish) in one stream.
    # "hi", "hi-Latn", "en-US" also valid.
    deepgram_language: str = "multi"
    # Deepgram is NOT the endpointer here — the LiveKit turn detector is.
    # 25ms is the plugin default and is deliberate. Don't raise this to fix turn-taking.
    deepgram_endpointing_ms: int = 25
    deepgram_numerals: bool = False
    # Comma-separated boost terms. nova-3 only (`keyterm`); ignored on Flux-less models.
    deepgram_keyterms: str = ""

    # --- STT: Deepgram Flux (alternate, built-in end-of-turn detection) ---
    flux_model: str = "flux-general-multi"
    # Comma-separated BCP-47 hints, only honoured by flux-general-multi.
    flux_language_hints: str = "hi,en"
    flux_eot_threshold: float = 0.7
    # Must be <= flux_eot_threshold. Enables preemptive generation.
    flux_eager_eot_threshold: float = 0.5
    flux_eot_timeout_ms: int = 3000

    # --- LLM: Gemini ---
    gemini_temperature: float = 0.6
    # Voice replies should be short; long ones cost TTS time and get interrupted anyway.
    gemini_max_output_tokens: int = 2000
    # 0 disables gemini-2.5-flash's dynamic thinking budget, which otherwise burns
    # hundreds of ms to seconds before the first token streams.
    gemini_thinking_budget: int = 1

    # --- TTS: Cartesia ---
    cartesia_language: str = "hi"
    # sonic-3 accepts 0.6-2.0. Slightly faster speech lowers *perceived* latency.
    cartesia_speed: float = 1.0
    # Only needed for synced transcription, and sonic-3 restricts it to en/de/es/fr.
    cartesia_word_timestamps: bool = False

    # --- Turn handling ---
    # Silero default. Shorter values end turns sooner but need real silence.
    vad_min_silence_duration: float = 0.55
    # Raise above Silero's 0.5 default so steady fan noise is not "speech".
    vad_activation_threshold: float = 0.65
    endpointing_min_delay: float = 0.25
    endpointing_max_delay: float = 2.0
    preemptive_tts: bool = True
    # Soft enough that a short first "hello" can barge in during the greeting.
    interruption_min_words: int = 1
    interruption_min_duration: float = 0.2

    agent_instructions: str = (
        "You are a friendly, concise voice assistant. "
        "Keep replies short for spoken conversation. "
        "Always reply in the same language the user speaks. "
        "If they mix Hindi and English (Hinglish), mix them back naturally. "
        "Never mention that you are switching languages."
    )

    cors_origins: str = "http://localhost:3000"

    @property
    def deepgram_keyterms_list(self) -> list[str]:
        return [t.strip() for t in self.deepgram_keyterms.split(",") if t.strip()]

    @property
    def flux_language_hints_list(self) -> list[str]:
        return [h.strip() for h in self.flux_language_hints.split(",") if h.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
