# Converse backend

FastAPI token API + LiveKit voice agent (Deepgram STT → Gemini LLM → Cartesia TTS).

## Run API

```bash
cd backend
uv run uvicorn backend.main:app --reload --port 8000
# or: uv run backend
```

- `GET /health`
- `POST /rooms/token` — optional JSON `{ "room_name", "identity", "name" }`

## Run agent worker

```bash
cd backend
uv run agent dev
# or: uv run python -m backend.agents.worker dev
```

Requires LiveKit + provider keys in `.env` (see `.env.example`).

### Dashboard parity profile (`AGENT_PROFILE=dashboard`)

A/B against the LiveKit Cloud agent (MultilingualModel turn detection + ai-coustics Quail VF-S). Download turn-detector weights once before enabling:

```bash
cd backend
uv run python -m livekit.agents download-files
```

Then set `AGENT_PROFILE=dashboard` in `.env` and restart the agent.

## Swap providers

Set `STT_PROVIDER` / `LLM_PROVIDER` / `TTS_PROVIDER` in `.env`, and register a new builder in `src/di/container.py`.

Code lives under `src/` and is imported as `backend.*` (e.g. `src/core/config.py` → `backend.core.config`).
