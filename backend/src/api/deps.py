from backend.core.config import Settings, get_settings
from backend.di.container import AppContainer, get_container
from backend.providers.registry import ProviderRegistry


def get_settings_dep() -> Settings:
    return get_settings()


def get_container_dep() -> AppContainer:
    return get_container()


def get_registry_dep() -> ProviderRegistry:
    return get_container().registry
