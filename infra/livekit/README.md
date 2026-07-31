# Self-hosted LiveKit

Docker Compose stack for the LiveKit SFU + Redis.

Full setup (local quickstart, ports, production checklist): **[docs/self-hosting-livekit.md](../../docs/self-hosting-livekit.md)**.

```bash
cp .env.example .env
docker compose up -d
```

Then point `backend/.env` at `ws://localhost:7880` with the same API key/secret as `livekit.yaml`.
