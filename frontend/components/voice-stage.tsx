"use client";

import { AudioLines } from "lucide-react";

import { LiveCaptions } from "@/components/live-captions";
import {
  useVoiceSession,
  type AgentState,
  type VoiceStatus,
} from "@/hooks/use-voice-session";
import { cn } from "@/lib/utils";

function statusLabel(status: VoiceStatus, agentState: AgentState | null): string {
  if (status === "connecting") return "Connecting";
  if (status === "waiting_for_agent") return "Waiting for agent";
  if (status === "disconnecting") return "Disconnecting";
  if (status === "connected") {
    if (agentState === "thinking") return "Thinking";
    if (agentState === "speaking") return "Speaking";
    return "Listening";
  }
  return "Not connected";
}

function hintLabel(status: VoiceStatus, isConnected: boolean, isConnecting: boolean): string {
  if (isConnected) return "Tap to end";
  if (status === "waiting_for_agent") return "Agent joining…";
  if (isConnecting) return "Joining room…";
  return "Tap to talk";
}

export function VoiceStage() {
  const {
    status,
    error,
    captions,
    activeSegmentId,
    agentState,
    isConnected,
    isConnecting,
    toggle,
  } = useVoiceSession();

  const busy = status === "connecting" || status === "disconnecting";
  const label = statusLabel(status, agentState);
  const live =
    isConnected &&
    (agentState === "listening" ||
      agentState === "thinking" ||
      agentState === "speaking" ||
      agentState == null);

  return (
    <div className="relative flex min-h-full w-full flex-1">
      <div
        className={cn(
          "flex flex-1 flex-col items-center justify-center px-4 transition-[padding] duration-300",
          isConnected && "pr-[min(28rem,42vw)]",
        )}
      >
        <div className="mb-12 text-center">
          <p className="font-serif text-sm font-medium tracking-[0.22em] text-zinc-700/75 uppercase">
            Converse
          </p>
        </div>

        <div className="flex flex-col items-center gap-8">
          <div className="relative flex items-center justify-center">
            {isConnected ? (
              <>
                <span className="absolute size-36 animate-ping rounded-full bg-zinc-900/5" />
                <span className="absolute size-44 rounded-full border border-zinc-900/10" />
              </>
            ) : null}

            {isConnecting ? (
              <span className="absolute size-40 animate-pulse rounded-full border border-zinc-900/15" />
            ) : null}

            <button
              type="button"
              onClick={() => void toggle()}
              disabled={busy}
              aria-label={isConnected ? "End conversation" : "Start conversation"}
              className={cn(
                "relative z-10 flex size-28 items-center justify-center rounded-full transition-all duration-300",
                "shadow-[0_12px_40px_rgba(20,24,40,0.18)]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30 focus-visible:ring-offset-4",
                "disabled:opacity-60",
                isConnected
                  ? "scale-105 bg-zinc-900 text-white"
                  : "bg-zinc-950 text-white hover:scale-[1.03] hover:bg-zinc-900",
              )}
            >
              <AudioLines
                className={cn(
                  "size-9",
                  (isConnected || isConnecting) && "animate-pulse",
                )}
              />
            </button>
          </div>

          <div className="flex flex-col items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium tracking-[0.14em] uppercase",
                live
                  ? "bg-emerald-500/15 text-emerald-800"
                  : status === "waiting_for_agent"
                    ? "bg-amber-500/15 text-amber-800"
                    : "bg-zinc-900/5 text-zinc-500",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  live ? "bg-emerald-500" : "bg-zinc-400",
                  isConnecting && "animate-pulse bg-amber-500",
                  agentState === "speaking" && "bg-violet-500",
                  agentState === "thinking" && "animate-pulse bg-amber-500",
                )}
              />
              {label}
            </span>

            <p className="text-sm text-zinc-600/80">
              {hintLabel(status, isConnected, isConnecting)}
            </p>

            {error ? (
              <p className="max-w-sm text-center text-xs text-red-600/90">{error}</p>
            ) : null}
          </div>
        </div>
      </div>

      <div
        className={cn(
          "absolute inset-y-0 right-0 z-20 w-[min(24rem,42vw)] transition-transform duration-300 ease-out",
          isConnected ? "translate-x-0" : "translate-x-full",
        )}
      >
        <LiveCaptions
          captions={captions}
          activeSegmentId={activeSegmentId}
          visible={isConnected}
        />
      </div>
    </div>
  );
}
