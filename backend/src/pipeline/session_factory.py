from livekit.agents import AgentSession
from livekit.plugins import silero

from backend.core.config import Settings
from backend.providers.registry import ProviderRegistry


class SessionFactory:
    """Builds a LiveKit AgentSession from settings + provider registry."""

    def __init__(self, settings: Settings, registry: ProviderRegistry) -> None:
        self._settings = settings
        self._registry = registry

    def create(self) -> AgentSession:
        return AgentSession(
            vad=silero.VAD.load(),
            stt=self._registry.resolve_stt(self._settings.stt_provider, self._settings),
            llm=self._registry.resolve_llm(self._settings.llm_provider, self._settings),
            tts=self._registry.resolve_tts(self._settings.tts_provider, self._settings),
        )
