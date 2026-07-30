from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from livekit.api import AccessToken, VideoGrants
from pydantic import BaseModel

from backend.api.deps import get_settings_dep
from backend.core.config import Settings

router = APIRouter(prefix="/rooms", tags=["rooms"])


class TokenRequest(BaseModel):
    room_name: str | None = None
    identity: str | None = None
    name: str | None = None


class TokenResponse(BaseModel):
    token: str
    url: str
    room_name: str
    identity: str


@router.post("/token", response_model=TokenResponse)
def create_room_token(
    body: TokenRequest | None = None,
    settings: Settings = Depends(get_settings_dep),
) -> TokenResponse:
    if not settings.livekit_url or not settings.livekit_api_key or not settings.livekit_api_secret:
        raise HTTPException(
            status_code=500,
            detail="LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET are required",
        )

    request = body or TokenRequest()
    room_name = request.room_name or f"room-{uuid4().hex[:8]}"
    identity = request.identity or f"user-{uuid4().hex[:8]}"
    display_name = request.name or identity

    token = (
        AccessToken(settings.livekit_api_key, settings.livekit_api_secret)
        .with_identity(identity)
        .with_name(display_name)
        .with_grants(
            VideoGrants(
                room_join=True,
                room=room_name,
                can_publish=True,
                can_subscribe=True,
            )
        )
        .to_jwt()
    )

    return TokenResponse(
        token=token,
        url=settings.livekit_url,
        room_name=room_name,
        identity=identity,
    )
