"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  layoutStreakSky,
  shouldCelebrateStar,
  type StreakSkyMemory,
} from "@/lib/home/streakConstellation";
import { fetchStreakStats, localTodayKey } from "@/lib/home/streakStats";
import { useSkySize } from "@/lib/motion/preferences";

/** Four soft points around 0,0 with a reach of 10. */
export const STAR_PATH =
  "M0 -10 Q1.7 -1.7 10 0 Q1.7 1.7 0 10 Q-1.7 1.7 -10 0 Q-1.7 -1.7 0 -10 Z";

function memoryKey(userId: string) {
  return `halo-streak-sky:${userId}`;
}

function readMemory(userId: string): StreakSkyMemory | null {
  try {
    const raw = localStorage.getItem(memoryKey(userId));
    return raw ? (JSON.parse(raw) as StreakSkyMemory) : null;
  } catch {
    return null;
  }
}

function writeMemory(userId: string, memory: StreakSkyMemory) {
  try {
    localStorage.setItem(memoryKey(userId), JSON.stringify(memory));
  } catch {
    // Private browsing: the star may sparkle again, nothing else changes.
  }
}

/**
 * One star for each day of the current streak, joined into constellations.
 * The count comes straight from the existing streak calculation.
 */
export function StreakSky({
  userId,
  waitForReveals = false,
}: {
  userId: string;
  /** Another celebration is on screen, so hold the new star until it closes. */
  waitForReveals?: boolean;
}) {
  const waiting = useRef(waitForReveals);
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [sky, setSky] = useState<{ days: number; newest: number | null }>({
    days: 0,
    newest: null,
  });
  const size = useSkySize();

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const stats = await fetchStreakStats();
      // A failed request is not a broken streak. Keep the stars that are up.
      if (cancelled || stats.failed) return;

      const today = localTodayKey();
      const celebrate = shouldCelebrateStar(
        stats.streakDays,
        stats.sessionsToday,
        today,
        readMemory(userId),
      );
      if (celebrate && waiting.current) {
        setSky({ days: stats.streakDays - 1, newest: null });
        return;
      }
      if (celebrate) writeMemory(userId, { day: today, count: stats.streakDays });

      setSky((prev) => {
        if (celebrate) {
          return { days: stats.streakDays, newest: stats.streakDays - 1 };
        }
        return prev.days === stats.streakDays
          ? prev
          : { days: stats.streakDays, newest: null };
      });
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    const onRevealsDone = () => {
      waiting.current = false;
      void load();
    };
    void load();
    window.addEventListener("halo:reveals-done", onRevealsDone);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener("halo:reveals-done", onRevealsDone);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId]);

  const { stars, lines } = useMemo(
    () => layoutStreakSky(sky.days, size),
    [sky.days, size],
  );

  const unit = size === "phone" ? 0.62 : 0.86;

  return (
    <div
      ref={boxRef}
      className="streak-sky universe-stage"
      data-streak-stars={stars.length}
    >
      {box && stars.length > 0 ? (
        <svg
          width={box.w}
          height={box.h}
          viewBox={`0 0 ${box.w} ${box.h}`}
          className="absolute inset-0 block overflow-visible"
          role="img"
          aria-label={`${stars.length} streak ${stars.length === 1 ? "star" : "stars"}, one for each day in a row`}
        >
          <defs>
            <radialGradient id="streak-star-glow">
              <stop offset="0.15" stopColor="var(--gold)" stopOpacity="1" />
              <stop offset="0.55" stopColor="var(--gold)" stopOpacity="0.32" />
              <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
            </radialGradient>
          </defs>
          {lines.map((line) => {
            const a = stars[line.from]!;
            const b = stars[line.to]!;
            // Always drawn outward from the older star.
            const isNew = Math.max(line.from, line.to) === sky.newest;
            const [start, end] = line.from < line.to ? [a, b] : [b, a];
            return (
              <line
                key={line.key}
                x1={(start.x / 100) * box.w}
                y1={(start.y / 100) * box.h}
                x2={(end.x / 100) * box.w}
                y2={(end.y / 100) * box.h}
                pathLength={1}
                className="streak-line"
                data-new={isNew ? "true" : undefined}
              />
            );
          })}
          {stars.map((star) => {
            const isNew = star.index === sky.newest;
            return (
              <g
                key={star.index}
                transform={`translate(${(star.x / 100) * box.w} ${(star.y / 100) * box.h})`}
              >
                <g
                  className="streak-star"
                  data-new={isNew ? "true" : undefined}
                  style={
                    {
                      "--arrive": `${Math.min(star.index, 30) * 35}ms`,
                      "--twinkle": `${(-star.phase * 5).toFixed(2)}s`,
                    } as CSSProperties
                  }
                >
                  <circle
                    r={17 * star.size * unit}
                    fill="url(#streak-star-glow)"
                    className="streak-star-glow"
                  />
                  <path
                    d={STAR_PATH}
                    transform={`scale(${(star.size * unit).toFixed(3)})`}
                    className="streak-star-shape"
                  />
                </g>
                {isNew ? <NewStarSparkle scale={unit} /> : null}
              </g>
            );
          })}
        </svg>
      ) : null}
    </div>
  );
}

/** A brief flourish around a star that was just earned. */
function NewStarSparkle({ scale }: { scale: number }) {
  return (
    <g transform={`scale(${scale})`} aria-hidden="true">
      <circle r="12" className="streak-new-ring" />
      {[20, 92, 150, 215, 290, 335].map((angle, i) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            d={STAR_PATH}
            className="streak-new-spark"
            style={
              {
                "--spark": `${1150 + (i % 3) * 90}ms`,
                "--reach": `${30 + (i % 2) * 12}px`,
              } as CSSProperties
            }
          />
        </g>
      ))}
    </g>
  );
}
