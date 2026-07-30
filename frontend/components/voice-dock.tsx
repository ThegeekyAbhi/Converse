"use client";

import { AudioLines } from "lucide-react";

import { LiveCaptions } from "@/components/live-captions";
import { useVoiceSession } from "@/hooks/use-voice-session";
import { cn } from "@/lib/utils";

export function VoiceDock() {
  const {
    status,
    error,
    captions,
    isConnected,
    isConnecting,
    toggle,
  } = useVoiceSession();

  const busy = status === "connecting" || status === "disconnecting";

  const statusLabel =
    status === "connecting"
      ? "Connecting"
      : status === "connected"
        ? "Connected · listening"
        : status === "disconnecting"
          ? "Disconnecting"
          : status === "error"
            ? "Not connected"
            : "Not connected";

  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-8">
      <LiveCaptions captions={captions} visible={isConnected} />

      <div className="relative flex items-center justify-center">
        {isConnected ? (
          <>
            <span className="absolute size-36 rounded-full bg-zinc-900/5 animate-ping" />
            <span className="absolute size-44 rounded-full border border-zinc-900/10" />
          </>
        ) : null}

        {isConnecting ? (
          <span className="absolute size-40 rounded-full border border-zinc-900/15 animate-pulse" />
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
              ? "bg-zinc-900 text-white scale-105"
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
            isConnected
              ? "bg-emerald-500/15 text-emerald-800"
              : "bg-zinc-900/5 text-zinc-500",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              isConnected ? "bg-emerald-500" : "bg-zinc-400",
              isConnecting && "animate-pulse bg-amber-500",
            )}
          />
          {statusLabel}
        </span>

        <p className="text-sm text-zinc-600/80">
          {isConnected
            ? "Tap to end"
            : isConnecting
              ? "Joining room…"
              : "Tap to talk"}
        </p>

        {error ? (
          <p className="max-w-sm text-center text-xs text-red-600/90">{error}</p>
        ) : null}
      </div>
    </div>
  );
}
