# How we self-host LiveKit

Converse uses a **self-hosted LiveKit SFU** (media + signalling) via Docker Compose. The FastAPI token API and voice agent worker stay on the host — they only need `LIVEKIT_URL` / API key / secret.

You still pay providers for STT / LLM / TTS. LiveKit itself is your infra (CPU + bandwidth), not LiveKit Cloud.

## What runs where


| Piece               | How we run it                    | Why                                                                      |
| ------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| **LiveKit server**  | Docker Compose (`infra/livekit`) | WebRTC rooms, signalling, media                                          |
| **Redis**           | Same Compose file                | Room / session state for LiveKit (needed for prod-shaped and multi-node) |
| **FastAPI + agent** | Host (`uv`)                      | Token minting + STT→LLM→TTS pipeline                                     |
| **Frontend**        | Host (`pnpm`)                    | Gets token + `LIVEKIT_URL` from the API                                  |


```text
Browser ──POST /rooms/token──► FastAPI
Browser ◄──JWT + LIVEKIT_URL── FastAPI
Browser ◄──── WebRTC ────────► LiveKit (compose)
Agent worker ◄── RTC ────────► LiveKit
LiveKit ─────────────────────► Redis
```

All Compose files live in `[infra/livekit/](../infra/livekit/)`:

```text
infra/livekit/
  docker-compose.yml   # livekit-server + redis
  livekit.yaml         # SFU config (ports, redis, keys, TURN)
  .env.example         # values to mirror into backend/.env
```

---



## Local: Docker Compose steps



### Step 1 — Start the SFU

```bash
cd infra/livekit
cp .env.example .env
docker compose up -d
docker compose ps
docker compose logs -f livekit   # optional
```

This starts:

1. **Redis** — healthchecked; LiveKit waits until it is up
2. **livekit-server** (`v1.13.1`) — mounts `livekit.yaml`, publishes:


| Port              | Role                                      |
| ----------------- | ----------------------------------------- |
| `7880/tcp`        | WebSocket signalling + RoomService API    |
| `7881/tcp`        | WebRTC TCP fallback                       |
| `50000–50100/udp` | RTP media (narrow range for local Docker) |


Local URL: `ws://localhost:7880`

Default keys (same as LiveKit `--dev` — fine for laptop only):

```text
API key:    devkey
API secret: secret
```

These are set under `keys:` in `livekit.yaml`. They **must** match whatever you put in `backend/.env`.

### Step 2 — Wire Converse to the local SFU

In `backend/.env`:

```bash
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
```



### Step 3 — Run API + agent

```bash
cd backend
uv run uvicorn backend.main:app --reload --port 8000

# other terminal
cd backend
uv run agent dev
```

The frontend still calls `POST /rooms/token`. The API returns your self-hosted `LIVEKIT_URL` plus a JWT signed with the same key/secret.

### Step 4 — Stop

```bash
cd infra/livekit
docker compose down
```

---

