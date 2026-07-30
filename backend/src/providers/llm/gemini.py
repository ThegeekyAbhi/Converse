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
            temperature=settings.gemini_temperature,
            max_output_tokens=settings.gemini_max_output_tokens,
          
            thinking_config={"thinking_budget": settings.gemini_thinking_budget},
        )
