"use client";

import { useEffect, useRef } from "react";

import type { Caption } from "@/hooks/use-voice-session";
import { cn } from "@/lib/utils";

type LiveCaptionsProps = {
  captions: Caption[];
  visible: boolean;
};

export function LiveCaptions({ captions, visible }: LiveCaptionsProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [captions]);

  if (!visible) return null;

  return (
    <div className="mx-auto flex h-44 w-full max-w-lg flex-col justify-end overflow-hidden">
      {captions.length === 0 ? (
        <p className="text-center text-sm text-zinc-500/80">
          Captions will appear as you speak…
        </p>
      ) : (
        <div className="flex flex-col gap-3 overflow-y-auto px-2 pb-1">
          {captions.map((caption) => (
            <p
              key={caption.id}
              className={cn(
                "text-center text-[15px] leading-relaxed tracking-tight",
                caption.role === "you"
                  ? "text-zinc-500"
                  : "text-zinc-800",
                !caption.final && "opacity-70",
              )}
            >
              <span className="mr-2 text-[10px] font-medium tracking-[0.16em] uppercase opacity-50">
                {caption.role === "you" ? "You" : "Avatar"}
              </span>
              {caption.text}
            </p>
          ))}
          <div ref={endRef} />
        </div>
      )}
    </div>
  );
}
