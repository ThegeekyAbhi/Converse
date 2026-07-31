from typing import Any

from livekit.agents import AgentSession
from livekit.agents.voice.turn import TurnHandlingOptions

from backend.core.config import Settings
from backend.domain.enums import STTProviderName
from backend.providers.registry import ProviderRegistry


class SessionFactory:
    """Builds a LiveKit AgentSession from settings + provider registry."""

    def __init__(self, settings: Settings, registry: ProviderRegistry) -> None:
        self._settings = settings
        self._registry = registry

    def create(self, *, vad: Any) -> AgentSession:
        s = self._settings.for_session()
        return AgentSession(
            vad=vad,
            stt=self._registry.resolve_stt(s.stt_provider, s),
            llm=self._registry.resolve_llm(s.llm_provider, s),
            tts=self._registry.resolve_tts(s.tts_provider, s),
            turn_handling=self._turn_handling(s),
        )

    def _turn_handling(self, s: Settings) -> TurnHandlingOptions:
        opts: TurnHandlingOptions = {
            "endpointing": {
                "min_delay": s.endpointing_min_delay,
                "max_delay": s.endpointing_max_delay,
            },
            "preemptive_generation": {
                "enabled": s.preemptive_generation,
                "preemptive_tts": s.preemptive_tts,
            },
            "interruption": {
                "min_words": s.interruption_min_words,
                "min_duration": s.interruption_min_duration,
            },
        }

        # Dashboard parity: neural EOT like LiveKit Cloud assistant-25a8.
        # Lazy import so default profile does not boot the turn-detector inference proc.
        if s.is_dashboard_profile:
            from livekit.plugins.turn_detector.multilingual import MultilingualModel

            opts["turn_detection"] = MultilingualModel(
                unlikely_threshold=s.turn_detector_unlikely_threshold,
            )
            return opts

        # Flux detects end-of-turn inside the STT stream. Stacking the neural turn
        # detector on top pays for both and gains nothing.
        if s.stt_provider == STTProviderName.DEEPGRAM_FLUX:
            opts["turn_detection"] = "stt"

        return opts
