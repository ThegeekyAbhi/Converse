from livekit.plugins import deepgram

from backend.core.config import Settings
from backend.domain.enums import STTProviderName


class DeepgramSTTBuilder:
    name = STTProviderName.DEEPGRAM.value

    def build(self, settings: Settings) -> deepgram.STT:
        if not settings.deepgram_api_key:
            raise ValueError("DEEPGRAM_API_KEY is required for Deepgram STT")
        # `keyterm` is nova-3 only, and Deepgram rejects it alongside language="multi".
        extra: dict[str, object] = {}
        keyterm = settings.deepgram_keyterms_list
        if keyterm and settings.deepgram_language != "multi":
            extra["keyterm"] = keyterm

        return deepgram.STT(
            api_key=settings.deepgram_api_key,
            model=settings.deepgram_model,
            # "multi" handles English, Hindi, and mid-sentence Hinglish in one stream.
            language=settings.deepgram_language,
            # Required for the session's preemptive generation.
            interim_results=True,
            # Punctuation and filler words both improve turn-detector accuracy.
            punctuate=True,
            filler_words=True,
            # Adds formatting delay for no benefit in a spoken pipeline.
            smart_format=False,
            numerals=settings.deepgram_numerals,
            # Deepgram is not the endpointer here — the turn detector is.
            endpointing_ms=settings.deepgram_endpointing_ms,
            **extra,
        )
