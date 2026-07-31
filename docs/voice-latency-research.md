# Voice stack (current)

**Updated:** 2026-07-31

LiveKit Agents streams **STT → LLM → TTS**. We do not wait for a full LLM reply before Cartesia starts speaking. Feel comes from low TTFT/TTFB + solid turn-taking, not a custom streamer.

## Pipeline

```text
Mic → LiveKit WebRTC
  → Silero VAD          (speech on/off, barge-in)
  → Deepgram Nova-3     (transcript)
  → MultilingualModel   (user finished speaking?)
  → Gemini 3.5 Flash    (token stream)
  → Cartesia Sonic-3    (audio stream)
  → WebRTC + captions   (sync_transcription=False)
```

One-time: `uv run python -m livekit.agents download-files` (turn-detector weights).

## What each piece does

| Piece | Role | Impact | Cost |
|-------|------|--------|------|
| **Silero VAD** | Detects speech vs silence; drives barge-in | Without it, interrupts and turn gates break | Free (local CPU) |
| **Deepgram Nova-3** | Streaming STT (`language=hi`, interims on) | Transcription quality + interim text for the session | Deepgram usage |
| **MultilingualModel** | Semantic end-of-turn (not just silence) | Fewer mid-sentence cuts; better Hinglish pauses | Free (local CPU) |
| **Gemini 3.5 Flash** | Streams reply tokens (`thinking_budget=0`) | Biggest TTFT lever — thinking off = faster first audio | Gemini tokens |
| **Cartesia Sonic-3** | Streams TTS as text arrives | Perceived latency ≈ TTFT + TTFB, not full answer length | Cartesia usage |
| **LiveKit Agents** | Wires interruption, endpointing, LLM→TTS feed | Correct streaming by default | Self-host = your infra |

No agent-side noise cancellation (ai-coustics removed). Rely on browser AEC/NS + quiet mic for now.

## Latency model

Users judge **stop talking → hear first word**:

```text
E2E ≈ end_of_turn_delay + llm_node_ttft + tts_node_ttfb + network
```

Long answers still stream: audio starts early; total duration ≈ generation + play overlapping.

## Knobs that matter (defaults)

| Knob | Default | Why |
|------|---------|-----|
| `gemini_thinking_budget` | `0` | Cuts think-before-speak delay |
| `endpointing_min/max_delay` | `0.6` / `3.0` | Avoid cutting mid-sentence pauses |
| `turn_detector_unlikely_threshold` | `0.7` | How eager MultilingualModel is to end turn |
| `preemptive_generation` / `preemptive_tts` | `false` | Off to avoid discarded LLM/TTS cost |
| `interruption_min_words` / `min_duration` | `1` / `0.2` | Soft barge-in during greeting |
| `deepgram endpointing_ms` | `25` | Not our EOT; MultilingualModel owns that |
| `smart_format` | off | Formatting delay with no TTS benefit |
| `sync_transcription` | off | Captions ASAP, not lip-synced |
| Voice instructions | short plain text | Shorter replies = less TTS + cleaner interrupts |

Tunables live in `backend/src/core/config.py` and `backend/.env.example`.

## Code map

| Concern | File |
|---------|------|
| Session + turn handling | `backend/src/pipeline/session_factory.py` |
| Silero prewarm + room options | `backend/src/agents/worker.py` |
| Deepgram STT | `backend/src/providers/stt/deepgram.py` |
| Gemini | `backend/src/providers/llm/gemini.py` |
| Cartesia | `backend/src/providers/tts/cartesia.py` |
| Stage metrics | `backend/src/pipeline/metrics.py` |
