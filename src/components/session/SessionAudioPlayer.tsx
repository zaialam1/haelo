"use client";

import { HaloOrbit } from "@/components/ui/HaloOrbit";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { makeSeekableWavUrl } from "@/lib/audio/encodeWav";
import { getSessionAudioUrl } from "@/lib/sessions/audio";
import { baseAudioMimeType } from "@/lib/sessions/audioMime";

export type SessionAudioPlayerProps = {
  /** Private storage path — signed on demand. Omit when using src. */
  storagePath?: string | null;
  /** Direct playable URL (blob: or signed). */
  src?: string | null;
  label?: string;
  accentColor?: string;
  className?: string;
  /** Known duration from DB; refined when metadata loads. */
  durationHintSeconds?: number | null;
  /** Container MIME (no codecs) so Chrome can decode the file. */
  mimeType?: string | null;
};

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function finitePositive(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

function usableDuration(audioDuration: number, fallback: number): number {
  const media = finitePositive(audioDuration);
  const hint = finitePositive(fallback);
  if (media > 0 && hint > 0) {
    // MediaRecorder WebM often reports a short or incomplete duration.
    // Prefer the recorded length when the media metadata is clearly off.
    if (media < hint * 0.6 || media > hint * 1.8) return hint;
    return media;
  }
  return media || hint;
}

async function probeMediaDuration(audio: HTMLAudioElement): Promise<number> {
  if (finitePositive(audio.duration) && audio.duration !== Infinity) {
    return audio.duration;
  }

  return await new Promise((resolve) => {
    const finish = (value: number) => {
      audio.removeEventListener("durationchange", onDuration);
      audio.removeEventListener("timeupdate", onTime);
      resolve(finitePositive(value));
    };
    const onDuration = () => {
      if (finitePositive(audio.duration) && audio.duration !== Infinity) {
        finish(audio.duration);
      }
    };
    const onTime = () => {
      if (finitePositive(audio.duration) && audio.duration !== Infinity) {
        try {
          audio.currentTime = 0;
        } catch {
          // ignore
        }
        finish(audio.duration);
      }
    };
    audio.addEventListener("durationchange", onDuration);
    audio.addEventListener("timeupdate", onTime);
    try {
      audio.currentTime = 1e101;
    } catch {
      finish(0);
    }
    window.setTimeout(() => finish(audio.duration), 1200);
  });
}

export function SessionAudioPlayer({
  storagePath,
  src,
  label = "Recording",
  accentColor = "var(--violet)",
  className,
  durationHintSeconds,
  mimeType,
}: SessionAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const probingRef = useRef(false);
  const labelId = useId();
  const sliderId = useId();

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(
    typeof durationHintSeconds === "number" && durationHintSeconds > 0
      ? durationHintSeconds
      : 0,
  );
  const [signedSrc, setSignedSrc] = useState<string | null>(null);
  /** The playable copy, and which recording it was made from. */
  const [prepared, setPrepared] = useState<{
    from: string;
    url: string;
    decodedDuration: number;
  } | null>(null);
  const wavUrlRef = useRef<string | null>(null);

  const hint =
    typeof durationHintSeconds === "number" && durationHintSeconds > 0
      ? durationHintSeconds
      : 0;
  const resolvedSrc = src ?? signedSrc;
  const ready = prepared && prepared.from === resolvedSrc ? prepared : null;
  const activeSrc = ready?.url ?? null;
  const decodedDuration = ready?.decodedDuration ?? 0;
  const displayDuration =
    decodedDuration > 0 ? decodedDuration : usableDuration(duration, hint);
  const busy = loading || Boolean(resolvedSrc && !ready);

  // A different recording starts from the beginning.
  const [timedSrc, setTimedSrc] = useState(resolvedSrc);
  if (timedSrc !== resolvedSrc) {
    setTimedSrc(resolvedSrc);
    setCurrentTime(0);
  }

  useEffect(() => {
    if (src || !storagePath) return;

    let cancelled = false;

    void (async () => {
      setLoading(true);
      try {
        const url = await getSessionAudioUrl(storagePath);
        if (!cancelled) {
          setSignedSrc(url);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Could not load this recording.",
          );
          setSignedSrc(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [storagePath, src]);

  const playbackType =
    decodedDuration > 0 ? "audio/wav" : baseAudioMimeType(mimeType);

  useEffect(() => {
    if (!resolvedSrc) return;

    let cancelled = false;
    const playOriginal = () =>
      setPrepared({ from: resolvedSrc, url: resolvedSrc, decodedDuration: 0 });

    void makeSeekableWavUrl(resolvedSrc)
      .then((wav) => {
        if (cancelled) {
          if (wav?.url) URL.revokeObjectURL(wav.url);
          return;
        }
        if (wavUrlRef.current) {
          URL.revokeObjectURL(wavUrlRef.current);
          wavUrlRef.current = null;
        }
        if (wav) {
          wavUrlRef.current = wav.url;
          setPrepared({
            from: resolvedSrc,
            url: wav.url,
            decodedDuration: wav.duration,
          });
          setDuration(wav.duration);
          setError(null);
        } else {
          playOriginal();
        }
      })
      .catch(() => {
        if (!cancelled) playOriginal();
      });

    return () => {
      cancelled = true;
      if (wavUrlRef.current) {
        URL.revokeObjectURL(wavUrlRef.current);
        wavUrlRef.current = null;
        setPrepared(null);
      }
    };
  }, [resolvedSrc]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeSrc) return;
    setCurrentTime(0);
    probingRef.current = false;
    audio.load();
  }, [activeSrc, playbackType]);

  const syncDurationFromAudio = useCallback(() => {
    if (decodedDuration > 0) {
      setDuration(decodedDuration);
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    const next = usableDuration(audio.duration, hint);
    if (next > 0) setDuration(next);

    if (
      probingRef.current ||
      (finitePositive(audio.duration) && audio.duration !== Infinity)
    ) {
      return;
    }

    probingRef.current = true;
    void probeMediaDuration(audio)
      .then((probed) => {
        const resolved = usableDuration(probed, hint);
        if (resolved > 0) setDuration(resolved);
      })
      .finally(() => {
        probingRef.current = false;
      });
  }, [decodedDuration, hint]);

  const seekToRatio = useCallback(
    (ratio: number) => {
      const audio = audioRef.current;
      if (!audio) return;

      const total =
        decodedDuration || displayDuration || usableDuration(audio.duration, hint);
      if (total <= 0) return;

      const clamped = Math.min(1, Math.max(0, ratio));
      const next = clamped * total;

      try {
        audio.currentTime = next;
      } catch {
        return;
      }
      setCurrentTime(next);
    },
    [decodedDuration, displayDuration, hint],
  );

  const seekFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      seekToRatio((clientX - rect.left) / rect.width);
    },
    [seekToRatio],
  );

  async function togglePlay() {
    const audio = audioRef.current;
    if (!audio || !activeSrc) return;
    setError(null);

    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }

    try {
      setLoading(true);
      syncDurationFromAudio();
      await audio.play();
      setPlaying(true);
    } catch (e) {
      setPlaying(false);
      setError(e instanceof Error ? e.message : "Could not play this recording.");
    } finally {
      setLoading(false);
    }
  }

  function restart() {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
    } catch {
      return;
    }
    setCurrentTime(0);
  }

  function onTrackPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (displayDuration <= 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    seekFromClientX(e.clientX);
  }

  function onTrackPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    e.preventDefault();
    seekFromClientX(e.clientX);
  }

  function onTrackPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  function onSliderKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (displayDuration <= 0) return;

    const step = e.shiftKey ? 5 : 2;
    let handled = true;

    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      seekToRatio(Math.max(0, currentTime - step) / displayDuration);
    } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      seekToRatio(Math.min(displayDuration, currentTime + step) / displayDuration);
    } else if (e.key === "Home") {
      seekToRatio(0);
    } else if (e.key === "End") {
      seekToRatio(1);
    } else {
      handled = false;
    }

    if (handled) e.preventDefault();
  }

  const progress =
    displayDuration > 0
      ? Math.min(1, Math.max(0, currentTime / displayDuration))
      : 0;

  if (!storagePath && !src) {
    return (
      <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
        No recording available.
      </p>
    );
  }

  return (
    <div className={className}>
      <audio
        ref={audioRef}
        preload="auto"
        onLoadedMetadata={syncDurationFromAudio}
        onDurationChange={syncDurationFromAudio}
        onCanPlay={() => {
          setError(null);
          syncDurationFromAudio();
        }}
        onTimeUpdate={(e) => {
          if (!draggingRef.current) {
            setCurrentTime(e.currentTarget.currentTime);
          }
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(displayDuration || 0);
        }}
        onError={() => {
          setError("Could not play this recording.");
          setPlaying(false);
        }}
        className="sr-only"
        aria-labelledby={labelId}
      >
        {activeSrc ? (
          <source src={activeSrc} type={playbackType} />
        ) : null}
      </audio>

      <p id={labelId} className="sr-only">
        {label}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={busy || !activeSrc}
          aria-label={playing ? `Pause ${label}` : `Play ${label}`}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-4 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{
            background: `color-mix(in srgb, ${accentColor} 22%, var(--surface))`,
            color: "var(--foreground)",
          }}
        >
          <span aria-hidden="true" className="text-base leading-none">
            {playing ? "❚❚" : "▶"}
          </span>
          <span className="ml-2">{playing ? "Pause" : "Play"}</span>
        </button>

        <button
          type="button"
          onClick={restart}
          disabled={!activeSrc}
          aria-label={`Restart ${label}`}
          className="inline-flex min-h-11 items-center justify-center rounded-full px-3 text-sm font-medium transition-opacity hover:opacity-80 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{ color: "var(--foreground-muted)" }}
        >
          Restart
        </button>
      </div>

      <div className="mt-4 flex w-full items-center gap-3">
        <span
          className="w-10 shrink-0 font-mono text-xs tabular-nums"
          style={{ color: "var(--foreground-muted)" }}
          aria-hidden="true"
        >
          {formatTime(currentTime)}
        </span>

        <div
          ref={trackRef}
          id={sliderId}
          role="slider"
          tabIndex={0}
          aria-label={`${label} playback position`}
          aria-valuemin={0}
          aria-valuemax={Math.round(displayDuration) || 0}
          aria-valuenow={Math.round(currentTime)}
          aria-valuetext={`${formatTime(currentTime)} of ${formatTime(displayDuration)}`}
          onKeyDown={onSliderKeyDown}
          onPointerDown={onTrackPointerDown}
          onPointerMove={onTrackPointerMove}
          onPointerUp={onTrackPointerUp}
          onPointerCancel={onTrackPointerUp}
          className="relative h-12 min-w-0 flex-1 cursor-pointer touch-none select-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          <div
            className="pointer-events-none absolute inset-y-[1.25rem] left-0 right-0 rounded-full"
            style={{
              background:
                "color-mix(in srgb, var(--foreground) 12%, transparent)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-y-[1.25rem] left-0 rounded-full"
            style={{
              width: `${progress * 100}%`,
              background: accentColor,
            }}
          />
          <div
            className="pointer-events-none absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-sm"
            style={{
              left: `${progress * 100}%`,
              background: "var(--surface)",
              border: `2px solid ${accentColor}`,
            }}
            aria-hidden="true"
          />
        </div>

        <span
          className="w-10 shrink-0 text-right font-mono text-xs tabular-nums"
          style={{ color: "var(--foreground-muted)" }}
          aria-hidden="true"
        >
          {formatTime(displayDuration)}
        </span>
      </div>

      {busy && !activeSrc ? (
        <p
          className="mt-2 flex items-center gap-2 text-xs"
          style={{ color: "var(--foreground-muted)" }}
        >
          <HaloOrbit size={16} />
          Loading audio…
        </p>
      ) : null}

      {error ? (
        <p
          className="mt-2 text-sm"
          style={{ color: "var(--rose-deep, #D478A0)" }}
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
