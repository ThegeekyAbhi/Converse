from livekit.plugins import deepgram

from backend.core.config import Settings
from backend.domain.enums import STTProviderName


class DeepgramFluxSTTBuilder:
    """Deepgram Flux — end-of-turn detection lives inside the STT stream.

    Removes the separate turn-detector round-trip entirely. Pair with
    `turn_handling={"turn_detection": "stt"}` (handled by SessionFactory).
    """

    name = STTProviderName.DEEPGRAM_FLUX.value

    def build(self, settings: Settings) -> deepgram.STTv2:
        if not settings.deepgram_api_key:
            raise ValueError("DEEPGRAM_API_KEY is required for Deepgram Flux STT")

        # The plugin raises if eager > eot. Fail here with a clearer message.
        if settings.flux_eager_eot_threshold > settings.flux_eot_threshold:
            raise ValueError(
                "FLUX_EAGER_EOT_THRESHOLD must be <= FLUX_EOT_THRESHOLD "
                f"(got {settings.flux_eager_eot_threshold} > {settings.flux_eot_threshold})"
            )

        # language_hint is only honoured by flux-general-multi.
        extra: dict[str, object] = {}
        hints = settings.flux_language_hints_list
        if hints and settings.flux_model == "flux-general-multi":
            extra["language_hint"] = hints

        return deepgram.STTv2(
            api_key=settings.deepgram_api_key,
            model=settings.flux_model,
            eot_threshold=settings.flux_eot_threshold,
            # Enables preemptive generation before the turn is confirmed.
            eager_eot_threshold=settings.flux_eager_eot_threshold,
            eot_timeout_ms=settings.flux_eot_timeout_ms,
            **extra,
        )
