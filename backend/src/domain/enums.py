from enum import StrEnum


class STTProviderName(StrEnum):
    DEEPGRAM = "deepgram"


class LLMProviderName(StrEnum):
    GEMINI = "gemini"


class TTSProviderName(StrEnum):
    CARTESIA = "cartesia"
