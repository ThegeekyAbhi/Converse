from livekit.plugins import google

from backend.core.config import Settings
from backend.domain.enums import LLMProviderName


class GeminiLLMBuilder:
    name = LLMProviderName.GEMINI.value

    def build(self, settings: Settings) -> google.LLM:
        if not settings.gemini_api_key:
            raise ValueError("GEMINI_API_KEY is required for Gemini LLM")
        return google.LLM(
            model=settings.gemini_model,
            api_key=settings.gemini_api_key,
        )
