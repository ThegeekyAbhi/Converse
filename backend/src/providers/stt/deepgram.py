from livekit.plugins import deepgram

from backend.core.config import Settings
from backend.domain.enums import STTProviderName


class DeepgramSTTBuilder:
    name = STTProviderName.DEEPGRAM.value

    def build(self, settings: Settings) -> deepgram.STT:
        if not settings.deepgram_api_key:
            raise ValueError("DEEPGRAM_API_KEY is required for Deepgram STT")
        return deepgram.STT(
            api_key=settings.deepgram_api_key,
            model=settings.deepgram_model,
        )
