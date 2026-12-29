"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const KEY = "halo-my-voice-seen";
const RECENT_MS = 3 * 24 * 60 * 60 * 1000;

function isNewSummary(generatedAt: string) {
  const time = Date.parse(generatedAt);
  if (!Number.isFinite(time)) return false;
  try {
    const seen = localStorage.getItem(KEY);
    if (seen) return time > Date.parse(seen);
    return Date.now() - time < RECENT_MS;
  } catch {
    return false;
  }
}

const SPARKS = [
  [12, 8],
  [84, 4],
  [28, 0],
  [68, 12],
  [48, 2],
  [94, 16],
] as const;

/** A short reveal the first time a new summary is opened. */
export function MyVoiceReveal({
  generatedAt,
  children,
}: {
  generatedAt: string;
  children: ReactNode;
}) {
  const [revealed, setRevealed] = useState<string | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    if (!isNewSummary(generatedAt)) return;
    timer.current = window.setTimeout(() => {
      setRevealed(generatedAt);
      try {
        localStorage.setItem(KEY, generatedAt);
      } catch {
        // Private browsing: the reveal may play again.
      }
    }, 60);
    return () => window.clearTimeout(timer.current);
  }, [generatedAt]);

  const isNew = revealed === generatedAt;
  return (
    <div className="my-voice-reveal relative" data-new={isNew ? "true" : undefined}>
      {isNew ? (
        <span className="my-voice-reveal-sky" aria-hidden="true">
          <span className="my-voice-reveal-halo" />
          {SPARKS.map(([x, y], i) => (
            <i
              key={x}
              style={{
                left: `${x}%`,
                top: `${y * 10}px`,
                animationDelay: `${200 + i * 110}ms`,
              }}
            />
          ))}
        </span>
      ) : null}
      {children}
    </div>
  );
}
