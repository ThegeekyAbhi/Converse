"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioPresets,
  Room,
  RoomEvent,
  Track,
  type Participant,
  type RemoteTrack,
} from "livekit-client";

import { createRoomToken } from "@/lib/api/rooms";

export type VoiceStatus =
  | "idle"
  | "connecting"
  | "waiting_for_agent"
  | "connected"
  | "disconnecting"
  | "error";

/** Mirrors LiveKit `lk.agent.state` (plus pre-connect buffering from newer agents). */
export type AgentState =
  | "idle"
  | "initializing"
  | "listening"
  | "thinking"
  | "speaking"
  | "pre-connect-buffering";

export type CaptionRole = "you" | "avatar";

export type Caption = {
  id: string;
  role: CaptionRole;
  text: string;
  final: boolean;
};

const MAX_CAPTIONS = 40;
const AGENT_READY_TIMEOUT_MS = 15_000;
const AGENT_STATE_ATTR = "lk.agent.state";

const AGENT_READY_STATES = new Set<string>([
  "listening",
  "thinking",
  "speaking",
  "pre-connect-buffering",
]);

function upsertCaptionList(prev: Caption[], caption: Caption): Caption[] {
  const idx = prev.findIndex((c) => c.id === caption.id);
  let next: Caption[];
  if (idx === -1) {
    next = [...prev, caption];
  } else {
    next = [...prev];
    next[idx] = caption;
  }
  if (next.length > MAX_CAPTIONS) {
    next = next.slice(-MAX_CAPTIONS);
  }
  return next;
}

function readAgentState(participant: Participant): AgentState | null {
  const raw = participant.attributes[AGENT_STATE_ATTR];
  return raw ? (raw as AgentState) : null;
}

function findAgentParticipant(room: Room): Participant | null {
  for (const participant of room.remoteParticipants.values()) {
    if (participant.isAgent) return participant;
  }
  return null;
}

function isAgentReady(state: AgentState | null): boolean {
  return state != null && AGENT_READY_STATES.has(state);
}

export function useVoiceSession() {
  const roomRef = useRef<Room | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const captionsRef = useRef<Caption[]>([]);
  const agentPendingRef = useRef<Caption | null>(null);
  const agentRafRef = useRef<number | null>(null);
  const agentTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [agentState, setAgentState] = useState<AgentState | null>(null);

  const flushCaptions = useCallback((next: Caption[]) => {
    captionsRef.current = next;
    setCaptions(next);
  }, []);

  /** User STT: apply immediately for instant feel. */
  const upsertUserCaption = useCallback(
    (caption: Caption) => {
      flushCaptions(upsertCaptionList(captionsRef.current, caption));
      setActiveSegmentId(caption.final ? null : caption.id);
    },
    [flushCaptions],
  );

  /** Agent text: coalesce to one paint per frame for smooth token growth. */
  const upsertAgentCaption = useCallback((caption: Caption) => {
    agentPendingRef.current = caption;
    setActiveSegmentId(caption.final ? null : caption.id);

    if (agentRafRef.current != null) return;

    agentRafRef.current = requestAnimationFrame(() => {
      agentRafRef.current = null;
      const pending = agentPendingRef.current;
      if (!pending) return;
      agentPendingRef.current = null;
      captionsRef.current = upsertCaptionList(captionsRef.current, pending);
      setCaptions(captionsRef.current);
    });
  }, []);

  const clearAgentTimeout = useCallback(() => {
    if (agentTimeoutRef.current != null) {
      clearTimeout(agentTimeoutRef.current);
      agentTimeoutRef.current = null;
    }
  }, []);

  const cleanup = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    clearAgentTimeout();

    if (agentRafRef.current != null) {
      cancelAnimationFrame(agentRafRef.current);
      agentRafRef.current = null;
    }
    agentPendingRef.current = null;

    if (audioElRef.current) {
      audioElRef.current.srcObject = null;
      audioElRef.current.remove();
      audioElRef.current = null;
    }

    if (room) {
      try {
        room.unregisterTextStreamHandler("lk.transcription");
      } catch {
        // handler may already be gone
      }
      room.removeAllListeners();
      await room.disconnect();
    }
  }, [clearAgentTimeout]);

  useEffect(() => {
    return () => {
      void cleanup();
    };
  }, [cleanup]);

  const attachRemoteAudio = useCallback((track: RemoteTrack) => {
    if (track.kind !== Track.Kind.Audio) return;

    let el = audioElRef.current;
    if (!el) {
      el = document.createElement("audio");
      el.autoplay = true;
      document.body.appendChild(el);
      audioElRef.current = el;
    }

    track.attach(el);
    void el.play().catch(() => undefined);
  }, []);

  const start = useCallback(async () => {
    if (
      status === "connecting" ||
      status === "waiting_for_agent" ||
      status === "connected"
    ) {
      return;
    }

    setError(null);
    captionsRef.current = [];
    setCaptions([]);
    setActiveSegmentId(null);
    setAgentState(null);
    setStatus("connecting");

    try {
      const creds = await createRoomToken({ name: "You" });
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        audioCaptureDefaults: {
          // Load-bearing for barge-in: without AEC the agent hears itself and
          // interrupts its own reply.
          echoCancellation: true,
          noiseSuppression: true,
          // AGC boosts steady fan noise into "speech" for Silero VAD.
          autoGainControl: false,
        },
        publishDefaults: {
          // livekit-client defaults to AudioPresets.music (48kbps). Speech is
          // 24kbps and is the right preset for a voice agent.
          audioPreset: AudioPresets.speech,
          // DTX can clip the first frames after silence.
          dtx: false,
          // Opus redundancy duplicates prior frames into each packet, trading
          // latency for packet-loss resilience. Worth A/B testing on a throttled
          // connection before keeping it off.
          red: false,
        },
      });
      roomRef.current = room;

      room.registerTextStreamHandler("lk.transcription", async (reader, participantInfo) => {
        const attrs = reader.info.attributes ?? {};
        const segmentId =
          attrs["lk.segment_id"] ??
          `${participantInfo.identity}-${reader.info.id}`;
        const role: CaptionRole =
          participantInfo.identity === room.localParticipant.identity
            ? "you"
            : "avatar";
        const apply = role === "you" ? upsertUserCaption : upsertAgentCaption;

        let text = "";
        for await (const chunk of reader) {
          text += chunk;
          apply({
            id: segmentId,
            role,
            text,
            final: false,
          });
        }

        const isFinal = attrs["lk.transcription_final"] === "true";
        apply({
          id: segmentId,
          role,
          text,
          final: isFinal,
        });
      });

      room.on(RoomEvent.TrackSubscribed, (track) => {
        attachRemoteAudio(track);
      });

      room.on(RoomEvent.Disconnected, () => {
        clearAgentTimeout();
        setStatus("idle");
        setActiveSegmentId(null);
        setAgentState(null);
      });

      const markAgentReady = (state: AgentState) => {
        clearAgentTimeout();
        setAgentState(state);
        setStatus("connected");
      };

      const syncAgentFromRoom = () => {
        const agent = findAgentParticipant(room);
        if (!agent) return;
        const state = readAgentState(agent);
        if (state) setAgentState(state);
        if (isAgentReady(state)) {
          markAgentReady(state!);
        }
      };

      room.on(RoomEvent.ParticipantConnected, (participant) => {
        if (!participant.isAgent) return;
        const state = readAgentState(participant);
        if (state) setAgentState(state);
        if (isAgentReady(state)) {
          markAgentReady(state!);
        }
      });

      room.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
        if (!participant.isAgent) return;
        const state = readAgentState(participant);
        if (state) setAgentState(state);
        if (isAgentReady(state)) {
          markAgentReady(state!);
        }
      });

      await room.connect(creds.url, creds.token);
      await room.localParticipant.setMicrophoneEnabled(true);

      for (const participant of room.remoteParticipants.values()) {
        for (const publication of participant.audioTrackPublications.values()) {
          if (publication.track) {
            attachRemoteAudio(publication.track);
          }
        }
      }

      setStatus("waiting_for_agent");

      // Arm before sync so a ready agent clears the timer immediately.
      agentTimeoutRef.current = setTimeout(() => {
        if (roomRef.current !== room) return;
        void (async () => {
          await cleanup();
          setStatus("error");
          setAgentState(null);
          setError(
            "Agent didn’t join in time. Is the worker running (`uv run agent dev`)?",
          );
        })();
      }, AGENT_READY_TIMEOUT_MS);

      syncAgentFromRoom();
    } catch (err) {
      await cleanup();
      setStatus("error");
      setAgentState(null);
      setError(err instanceof Error ? err.message : "Failed to start voice session");
    }
  }, [
    attachRemoteAudio,
    cleanup,
    clearAgentTimeout,
    status,
    upsertAgentCaption,
    upsertUserCaption,
  ]);

  const stop = useCallback(async () => {
    setStatus("disconnecting");
    await cleanup();
    setActiveSegmentId(null);
    setAgentState(null);
    setStatus("idle");
  }, [cleanup]);

  const toggle = useCallback(async () => {
    if (
      status === "connected" ||
      status === "waiting_for_agent" ||
      status === "connecting"
    ) {
      if (status === "connecting") return;
      await stop();
      return;
    }
    await start();
  }, [start, status, stop]);

  return {
    status,
    error,
    captions,
    activeSegmentId,
    agentState,
    isConnected: status === "connected",
    isConnecting: status === "connecting" || status === "waiting_for_agent",
    toggle,
  };
}
