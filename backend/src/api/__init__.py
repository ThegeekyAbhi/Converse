from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.routes import health, rooms
from backend.core.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Converse Voice API", version="0.1.0")

    origins = [origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()]
    allow_origins = ["*"] if settings.cors_origins == "*" else origins
    allow_credentials = settings.cors_origins != "*"

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allow_origins,
        allow_credentials=allow_credentials,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(rooms.router)
    return app
