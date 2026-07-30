from typing import Any

from backend.core.config import Settings
from backend.domain.enums import LLMProviderName, STTProviderName, TTSProviderName
from backend.domain.protocols import LLMBuilder, STTBuilder, TTSBuilder


class  ProviderRegistry:
    """Maps provider names to LiveKit plugin builders for DI / RnD swaps."""

    def __init__(self) -> None:
        self._stt: dict[STTProviderName, STTBuilder] = {}
        self._llm: dict[LLMProviderName, LLMBuilder] = {}
        self._tts: dict[TTSProviderName, TTSBuilder] = {}

    def register_stt(self, builder: STTBuilder) -> None:
        self._stt[STTProviderName(builder.name)] = builder

    def register_llm(self, builder: LLMBuilder) -> None:
        self._llm[LLMProviderName(builder.name)] = builder

    def register_tts(self, builder: TTSBuilder) -> None:
        self._tts[TTSProviderName(builder.name)] = builder

    def resolve_stt(self, name: STTProviderName, settings: Settings) -> Any:
        builder = self._stt.get(name)
        if builder is None:
            raise KeyError(f"STT provider not registered: {name}")
        return builder.build(settings)

    def resolve_llm(self, name: LLMProviderName, settings: Settings) -> Any:
        builder = self._llm.get(name)
        if builder is None:
            raise KeyError(f"LLM provider not registered: {name}")
        return builder.build(settings)

    def resolve_tts(self, name: TTSProviderName, settings: Settings) -> Any:
        builder = self._tts.get(name)
        if builder is None:
            raise KeyError(f"TTS provider not registered: {name}")
        return builder.build(settings)
