# Voice Latency Research: Why Converse Feels Fast (and What’s Next)

**Date:** 2026-07-30  
**Scope:** What we shipped in the LiveKit STT → LLM → TTS pipeline, why it feels responsive, and how to optimize further for long (3+ minute) spoken answers.  
**Clarification:** Chat notes said “stream LLM → STT”; for agent *answers* the production path is **LLM → TTS** (text-to-speech). STT remains the *user → text* path.

---

## 1. Executive summary

Converse does **not** wait for the full LLM reply before speaking. LiveKit `AgentSession` already runs a **streaming cascade**:

1. Deepgram streams interim transcripts while the user talks.  
2. The session can start the LLM **before** end-of-turn is confirmed (**preemptive generation**).  
3. Gemini streams tokens; Cartesia synthesizes audio as text arrives (**token → audio pipeline**).  
4. Captions stream to the UI on `lk.transcription` with `sync_transcription=False` (text ASAP, not paced to lips).

What made it “feel good” is mostly **removing serial waits** and **tuning the stages that dominate time-to-first-audio** — not inventing a custom streamer. For multi-minute answers, the same streaming path already plays audio while generation continues; the remaining work is measuring stage latency, controlling reply length/structure, and reducing discard/waste from preemption and interruptions.

---

## 2. Pipeline architecture (what we actually run)

```text
User mic
  → browser AEC/NS (AGC off)
  → LiveKit WebRTC (speech preset, DTX off)
  → Silero VAD (end-of-speech / turn gate)
  → Deepgram STT (interim + final)
  → LiveKit turn handling (endpointing + preemptive gen)
  → Gemini LLM (token stream)
  → Cartesia TTS (audio stream)
  → WebRTC playback + lk.transcription captions
```

| Stage | Provider | Streaming behavior |
|-------|----------|--------------------|
| STT | Deepgram nova-3 | `interim_results=True` → partial text while speaking |
| Turn | LiveKit + Silero | VAD + endpointing; optional Flux STT-native EOT |
| LLM | Gemini 2.5 Flash | Plugin streams tokens into the session |
| TTS | Cartesia sonic-3 | Consumes text as it arrives (not “full text then synthesize”) |
| Captions | Room text streams | User + agent text on `lk.transcription` |

**Anti-pattern we avoided:** buffer entire LLM completion → call TTS once → play. That makes time-to-first-audio ≈ full generation time (catastrophic for 3-minute answers). LiveKit’s voice pipeline is designed so **TTFA ≈ TTFT(LLM) + TTFB(TTS) + network**, independent of total answer length.

---

## 3. Approaches we followed (and why they worked)

### 3.1 Framework-first streaming (LiveKit Agents)

Instead of hand-rolling WebSocket glue between Gemini and Cartesia, we use `AgentSession` with swappable providers. The SDK owns:

- Scheduling speech handle / interruption  
- Feeding TTS from the LLM token stream  
- Publishing transcripts back to the room  

**Result:** Correct streaming semantics by default; we mostly configure knobs.

### 3.2 Preemptive generation + preemptive TTS

In `session_factory.py`:

```python
"preemptive_generation": {
    "enabled": True,
    "preemptive_tts": True,  # settings.preemptive_tts
}
```

**Idea:** Start LLM (and TTS) on strong interim transcripts *before* VAD confirms silence. By the time the user stops, first audio may already be buffered.

**Tradeoff:** Speculative work is discarded if the transcript changes or the user keeps talking. LiveKit docs note this is less favorable for long dictation; fine for short conversational turns.

**Why it feels good:** Cuts the “dead air” after the user stops — often the most noticeable lag in voice UX.

### 3.3 Kill LLM think-before-speak delay

Gemini 2.5 Flash can burn hundreds of ms–seconds on “thinking” before the first visible token. We set a tiny `thinking_budget` so **time-to-first-token (TTFT)** drops. That directly lowers time-to-first-audio because TTS cannot start until the first text chunk exists.

### 3.4 STT tuned for voice agents, not documents

Deepgram config choices that matter for latency and turn quality:

| Setting | Choice | Why |
|---------|--------|-----|
| `interim_results` | `True` | Required for preemptive generation |
| `smart_format` | `False` | Formatting adds delay; useless for TTS |
| `punctuate` / `filler_words` | `True` | Helps turn detection |
| `endpointing_ms` | `25` | Not our EOT; LiveKit/VAD owns turn end |
| `language` | `multi` | Hinglish without switching models |

### 3.5 Captions decoupled from lip-sync

`sync_transcription=False` emits agent text as soon as tokens exist, instead of delaying captions to match TTS playback. Frontend applies **user** caption updates immediately and coalesces **agent** updates to one paint per frame — instant STT feel without janky agent text.

### 3.6 Frontend readiness honesty

UI waits for `lk.agent.state` before advertising “Listening”. First-utterance speech into a cold agent used to look like “captions/STT broken.” Fixing readiness made the same streaming path *usable* on first go.

### 3.7 VAD / capture hygiene (reliability, not raw TTFA)

- Raise Silero `activation_threshold` (fan noise was holding turns open forever).  
- Restore sensible `min_silence_duration`.  
- Disable browser **AGC** (amplifies fan into fake speech).  
- Keep **AEC** (without it, barge-in fights the agent’s own voice).  
- `dtx: false` so first phonemes after silence aren’t clipped.

These don’t make the LLM faster; they make turns **complete** so the streaming reply path actually runs.

### 3.8 Observability hooks

`attach_metrics` logs per-turn:

- User: `transcription_delay`, `end_of_turn_delay`, …  
- Agent: `e2e_latency`, `llm_node_ttft`, `tts_node_ttfb`, `playback_latency`

This is the production method: **measure the dominant stage**, then swap models or knobs — don’t guess.

### 3.9 Soft barge-in + short spoken style

Lower interruption thresholds so a short “hello” during the greeting isn’t ignored. Instructions bias toward short spoken replies — long monologues hurt both latency *perception* and interruption UX even when audio is streamed.

### 3.10 Provider / process prewarm

Silero ONNX loads in `prewarm` once per worker process so the first call doesn’t block the event loop on model load.

---

## 4. Latency model (what “good” means)

For spoken agents, users judge **time from they stop talking → they hear the first word**, not total answer duration.

```text
E2E ≈ end_of_turn_delay
    + llm_node_ttft
    + tts_node_ttfb
    + network/playback
```

For a **3-minute** answer:

| Metric | Buffered (bad) | Streaming (ours) |
|--------|----------------|------------------|
| Time to first audio | ~ full LLM gen (+ full TTS) | ~ TTFT + TTFB |
| Time to last audio | same order as above + play | ~ gen time + play (overlap) |
| User experience | silent wait, then dump | starts talking quickly, keeps going |

So for long answers, streaming does **not** shorten total wall-clock of generation; it **hides** generation behind playback. That is the industry-standard goal.

---

## 5. Industry / production patterns (what “best” looks like)

Aligned with LiveKit’s latency guidance and common voice-agent practice:

1. **Always stream LLM → TTS** (sentence or token chunking). Never await full completion for TTS start.  
2. **Optimize TTFT and TTFB**, not total tokens. Prefer fast chat models for voice; reserve heavy reasoning for tools/offline.  
3. **Preemptive generation** for snappy turn-taking; disable or limit for long user monologues.  
4. **Sentence-boundary TTS flush** (many stacks send TTS at `.`/`?`/`!`) — LiveKit/Cartesia plugins handle chunking; avoid waiting for paragraph-sized buffers.  
5. **Measure per stage** (`llm_node_ttft`, `tts_node_ttfb`, `e2e_latency`) and A/B one variable at a time.  
6. **Colocate** agent workers near STT/LLM/TTS regions when possible.  
7. **Cache fixed phrases** (greetings) with pre-synthesized audio when you need zero TTFA on openers.  
8. **Realtime speech-to-speech models** (e.g. Gemini Live / OpenAI Realtime) as an alternate architecture when natural barge-in > tool-calling flexibility.  
9. **Cap spoken length** or structure long answers as multi-turn (“want me to go deeper?”) — 3 minutes of uninterrupted TTS is rarely what users want even if latency is fine.  
10. **Interruptibility** must stay cheap: streamed TTS should cancel mid-sentence without draining a huge buffer.

References (conceptual): LiveKit “Understand and Improve Voice Agent Latency”; LiveKit Agents preemptive generation docs; STT/LLM/TTS vendor streaming guides (Deepgram, Cartesia Sonic, Gemini streaming).

---

## 6. What can still be improved

### 6.1 High impact for long answers (3+ min)

| Improvement | Why |
|-------------|-----|
| Prompt / tool design: outline → spoken sections | Avoid one giant blob; natural pause points for barge-in |
| Soft max spoken length + “continue?” | Caps worst-case; keeps conversational |
| Watch `llm_node_ttft` / `tts_node_ttfb` under long gens | Confirm streaming isn’t accidentally buffering in a custom node |
| Disable or bound preemptive gen for long user speech | Less wasted LLM/TTS when transcript keeps changing |
| TTS sentence flush tuning | If first-audio is late despite low TTFT, chunking may be too coarse |

### 6.2 Turn detection / noise

| Improvement | Why |
|-------------|-----|
| Optional MultilingualModel / Deepgram Flux EOT | Semantic end-of-turn vs pure VAD under messy audio |
| Per-env VAD threshold | Office fan vs quiet room |
| Agent-side noise cancellation plugin | If browser NS isn’t enough |

### 6.3 Session / dispatch

| Improvement | Why |
|-------------|-----|
| Explicit agent dispatch before client join | Shrink cold-start before first caption |
| Named agents + metadata | Production multi-tenant hygiene |
| Greeting TTS cache | Instant first hello |

### 6.4 Product / UX

| Improvement | Why |
|-------------|-----|
| Surface metrics in admin (p50/p95 TTFT/TTFB) | Production regression detection |
| Caption finalization attrs on stream close | Sharper avatar caption finals |
| “Speaking” progress for long replies | Users tolerate length if they hear continuous speech + can interrupt |

### 6.5 Architecture fork (later)

If tool-calling is light and natural duplex matters most, evaluate a **realtime S2S** model path. Keep the current pipeline when you need provider swap, captions, and explicit STT text.

---

## 7. What we did *not* do (and don’t need for streaming)

- Custom “wait for full Gemini JSON then Cartesia” bridge  
- Raising Deepgram `endpointing_ms` to “fix latency” (wrong lever; hurts or confuses EOT)  
- Client-side Web Speech for agent voice (diverges from what the agent hears)  
- Syncing captions to TTS word timings for the happy path (`word_timestamps` off on purpose)

---

## 8. Summarized points

1. **Good feel = streaming end-to-end**, not a faster single API call: STT interims → preemptive LLM → token stream → TTS audio stream → live captions.  
2. **LiveKit Agents already streams LLM→TTS**; our job was configuration, not rebuilding the pipe.  
3. **Preemptive generation + `preemptive_tts=True`** hides end-of-turn dead air.  
4. **Low Gemini thinking budget** cuts TTFT — the main gate before TTS can start.  
5. **`interim_results` + no `smart_format`** keep STT cheap and enable preemption.  
6. **`sync_transcription=False` + immediate user caption upserts** make captions feel instant.  
7. **Agent-ready UI + VAD/AGC fixes** made the pipeline reliable; reliability reads as “fast.”  
8. **For 3-minute answers**, streaming already starts speech early; total duration still ≈ generation+play — optimize structure, interruptibility, and stage metrics.  
9. **Production method:** log `e2e_latency` / `llm_node_ttft` / `tts_node_ttfb`, find the dominant stage, change one thing.  
10. **Next wins:** long-answer UX (chunking / continue?), optional better EOT (Flux / turn model), dispatch/warm start, greeting TTS cache, optional realtime S2S later.

---

## 9. Key code map

| Concern | Location |
|---------|----------|
| Session + preemptive TTS | `backend/src/pipeline/session_factory.py` |
| VAD prewarm + caption sync off | `backend/src/agents/worker.py` |
| Deepgram streaming STT | `backend/src/providers/stt/deepgram.py` |
| Gemini TTFT knobs | `backend/src/providers/llm/gemini.py` |
| Cartesia streaming TTS | `backend/src/providers/tts/cartesia.py` |
| Latency logs | `backend/src/pipeline/metrics.py` |
| Tunables | `backend/src/core/config.py`, `backend/.env.example` |
| Captions + agent readiness | `frontend/hooks/use-voice-session.ts` |
