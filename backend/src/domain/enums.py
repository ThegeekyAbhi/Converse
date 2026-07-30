from enum import StrEnum


class STTProviderName(StrEnum):
    DEEPGRAM = "deepgram"
    DEEPGRAM_FLUX = "deepgram_flux"


class LLMProviderName(StrEnum):
    GEMINI = "gemini"


class TTSProviderName(StrEnum):
    CARTESIA = "cartesia"
