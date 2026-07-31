from typing import Any

from livekit.agents import AgentSession
from livekit.agents.voice.turn import TurnHandlingOptions
from livekit.plugins.turn_detector.multilingual import MultilingualModel

from backend.core.config import Settings
from backend.providers.registry import ProviderRegistry


class SessionFactory:
    """Builds a LiveKit AgentSession from settings + provider registry."""

    def __init__(self, settings: Settings, registry: ProviderRegistry) -> None:
        self._settings = settings
        self._registry = registry

    def create(self, *, vad: Any) -> AgentSession:
        s = self._settings
        return AgentSession(
            vad=vad,
            stt=self._registry.resolve_stt(s.stt_provider, s),
            llm=self._registry.resolve_llm(s.llm_provider, s),
            tts=self._registry.resolve_tts(s.tts_provider, s),
            turn_handling=self._turn_handling(s),
        )

    def _turn_handling(self, s: Settings) -> TurnHandlingOptions:
        return {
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
            "turn_detection": MultilingualModel(
                unlikely_threshold=s.turn_detector_unlikely_threshold,
            ),
        }
