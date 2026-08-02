# Converse backend

FastAPI token API + LiveKit voice agent (Deepgram STT → Gemini LLM → Cartesia TTS).

## Run API

```bash
cd backend
uv run uvicorn backend.main:app --reload --port 8000
# or: uv run backend
```

## Run API + agent together

```bash
cd backend
uv run launch-all
```

This starts the FastAPI server and the LiveKit agent worker in one process group so Railway can use a single startup command.

- `GET /health`
- `POST /rooms/token` — optional JSON `{ "room_name", "identity", "name" }`

## Run agent worker

```bash
cd backend
uv run agent dev
# or: uv run python -m backend.agents.worker dev
```

Requires LiveKit + provider keys in `.env` (see `.env.example`).

### Self-hosted LiveKit

To run the SFU locally instead of LiveKit Cloud:

```bash
cd infra/livekit
cp .env.example .env
docker compose up -d
```

Set `LIVEKIT_URL=ws://localhost:7880` with the compose key/secret in `backend/.env`. Full guide: [docs/self-hosting-livekit.md](../docs/self-hosting-livekit.md).

### Voice stack

Default path: Silero VAD, MultilingualModel end-of-turn, Deepgram Nova-3, Gemini, Cartesia Sonic-3. Download turn-detector weights once before first run:

```bash
cd backend
uv run python -m livekit.agents download-files
```

## Swap providers

Set `STT_PROVIDER` / `LLM_PROVIDER` / `TTS_PROVIDER` in `.env`, and register a new builder in `src/di/container.py`.

Code lives under `src/` and is imported as `backend.*` (e.g. `src/core/config.py` → `backend.core.config`).
