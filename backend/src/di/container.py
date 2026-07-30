from dataclasses import dataclass
from functools import lru_cache

from backend.core.config import Settings, get_settings
from backend.providers.llm.gemini import GeminiLLMBuilder
from backend.providers.registry import ProviderRegistry
from backend.providers.stt.deepgram import DeepgramSTTBuilder
from backend.providers.stt.deepgram_flux import DeepgramFluxSTTBuilder
from backend.providers.tts.cartesia import CartesiaTTSBuilder


@dataclass(frozen=True)
class AppContainer:
    settings: Settings
    registry: ProviderRegistry


def build_registry() -> ProviderRegistry:
    registry = ProviderRegistry()
    registry.register_stt(DeepgramSTTBuilder())
    registry.register_stt(DeepgramFluxSTTBuilder())
    registry.register_llm(GeminiLLMBuilder())
    registry.register_tts(CartesiaTTSBuilder())
    return registry


@lru_cache
def get_container() -> AppContainer:
    return AppContainer(
        settings=get_settings(),
        registry=build_registry(),
    )
