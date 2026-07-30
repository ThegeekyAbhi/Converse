"use client";

import { useEffect, useRef } from "react";

import type { Caption } from "@/hooks/use-voice-session";
import { cn } from "@/lib/utils";

type LiveCaptionsProps = {
  captions: Caption[];
  activeSegmentId: string | null;
  visible: boolean;
};

export function LiveCaptions({
  captions,
  activeSegmentId,
  visible,
}: LiveCaptionsProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible) return;
    // Instant stick-to-bottom — never smooth (smooth feels laggy for STT).
    endRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [captions, visible, activeSegmentId]);

  if (!visible) return null;

  return (
    <aside className="flex h-full w-full flex-col border-l border-zinc-900/8 bg-white/45 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-zinc-900/8 px-4 py-3">
        <div>
          <p className="text-[11px] font-medium tracking-[0.16em] text-zinc-500 uppercase">
            Live captions
          </p>
          <p className="mt-0.5 text-xs text-zinc-400">Streaming as you speak</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium tracking-wide text-emerald-800 uppercase">
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
          Live
        </span>
      </div>

      <div
        ref={scrollerRef}
        className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4"
      >
        {captions.length === 0 ? (
          <p className="text-sm text-zinc-400">
            Start talking — your words appear here instantly.
          </p>
        ) : (
          captions.map((caption) => {
            const isActive = caption.id === activeSegmentId && !caption.final;
            const isYou = caption.role === "you";

            return (
              <div
                key={caption.id}
                className={cn(
                  "flex flex-col gap-1",
                  isYou ? "items-start" : "items-start",
                )}
              >
                <span
                  className={cn(
                    "text-[10px] font-medium tracking-[0.14em] uppercase",
                    isYou ? "text-zinc-400" : "text-violet-700/70",
                  )}
                >
                  {isYou ? "You" : "Avatar"}
                </span>
                <p
                  className={cn(
                    "max-w-full text-pretty leading-relaxed",
                    isYou
                      ? "text-[13px] text-zinc-500"
                      : "text-[15px] font-medium text-zinc-900",
                    !caption.final && isYou && "text-zinc-600",
                  )}
                >
                  {caption.text}
                  {isActive ? (
                    <span
                      className={cn(
                        "ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse align-baseline",
                        isYou ? "bg-zinc-400" : "bg-violet-600",
                      )}
                      aria-hidden
                    />
                  ) : null}
                </p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
    </aside>
  );
}
