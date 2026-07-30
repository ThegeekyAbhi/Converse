from typing import TYPE_CHECKING, Any, Protocol

if TYPE_CHECKING:
    from backend.core.config import Settings


class STTBuilder(Protocol):
    name: str

    def build(self, settings: "Settings") -> Any:
        """Return a LiveKit-compatible STT plugin instance."""


class LLMBuilder(Protocol):
    name: str

    def build(self, settings: "Settings") -> Any:
        """Return a LiveKit-compatible LLM plugin instance."""


class TTSBuilder(Protocol):
    name: str

    def build(self, settings: "Settings") -> Any:
        """Return a LiveKit-compatible TTS plugin instance."""
