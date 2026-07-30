from livekit.plugins import cartesia

from backend.core.config import Settings
from backend.domain.enums import TTSProviderName


class CartesiaTTSBuilder:
    name = TTSProviderName.CARTESIA.value

    def build(self, settings: Settings) -> cartesia.TTS:
        if not settings.cartesia_api_key:
            raise ValueError("CARTESIA_API_KEY is required for Cartesia TTS")
        return cartesia.TTS(
            api_key=settings.cartesia_api_key,
            model=settings.cartesia_model,
            voice=settings.cartesia_voice_id,
            # Defaults to "en". The voice ID must be Hindi-capable to match.
            language=settings.cartesia_language,
            # Faster speech lowers perceived latency even when TTFB is unchanged.
            speed=settings.cartesia_speed,
            # On by default. sonic-3 only supports timestamps for en/de/es/fr, and
            # they're only needed for synced transcription, which is off.
            word_timestamps=settings.cartesia_word_timestamps,
        )
