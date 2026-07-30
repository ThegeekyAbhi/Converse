"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Room,
  RoomEvent,
  Track,
  type RemoteTrack,
} from "livekit-client";

import { createRoomToken } from "@/lib/api/rooms";

export type VoiceStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnecting"
  | "error";

export type CaptionRole = "you" | "avatar";

export type Caption = {
  id: string;
  role: CaptionRole;
  text: string;
  final: boolean;
};

export function useVoiceSession() {
  const roomRef = useRef<Room | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [captions, setCaptions] = useState<Caption[]>([]);

  const upsertCaption = useCallback((caption: Caption) => {
    setCaptions((prev) => {
      const idx = prev.findIndex((c) => c.id === caption.id);
      if (idx === -1) return [...prev, caption];
      const next = [...prev];
      next[idx] = caption;
      return next;
    });
  }, []);

  const cleanup = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;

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
  }, []);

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
    if (status === "connecting" || status === "connected") return;

    setError(null);
    setCaptions([]);
    setStatus("connecting");

    try {
      const creds = await createRoomToken({ name: "You" });
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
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

        let text = "";
        for await (const chunk of reader) {
          text += chunk;
          upsertCaption({
            id: segmentId,
            role,
            text,
            final: false,
          });
        }

        const isFinal = attrs["lk.transcription_final"] === "true";
        upsertCaption({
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
        setStatus("idle");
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

      setStatus("connected");
    } catch (err) {
      await cleanup();
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to start voice session");
    }
  }, [attachRemoteAudio, cleanup, status, upsertCaption]);

  const stop = useCallback(async () => {
    setStatus("disconnecting");
    await cleanup();
    setStatus("idle");
  }, [cleanup]);

  const toggle = useCallback(async () => {
    if (status === "connected") {
      await stop();
      return;
    }
    await start();
  }, [start, status, stop]);

  return {
    status,
    error,
    captions,
    isConnected: status === "connected",
    isConnecting: status === "connecting",
    toggle,
  };
}
