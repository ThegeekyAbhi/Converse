from enum import StrEnum


class AgentProfileName(StrEnum):
    DEFAULT = "default"
    DASHBOARD = "dashboard"


class STTProviderName(StrEnum):
    DEEPGRAM = "deepgram"
    DEEPGRAM_FLUX = "deepgram_flux"


class LLMProviderName(StrEnum):
    GEMINI = "gemini"


class TTSProviderName(StrEnum):
    CARTESIA = "cartesia"
