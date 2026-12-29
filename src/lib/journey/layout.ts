import type {
  JourneyMonthAnchor,
  JourneyNode,
  JourneyPlanetFilter,
  JourneySession,
  JourneyViewModel,
} from "@/lib/journey/types";

function monthKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthShort(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "long" });
}

function monthLong(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

/** How much of each gap is fixed, so same-day sessions never pile up. */
const EVEN_SHARE = 0.5;

/**
 * Left to right, oldest to newest. Longer breaks leave more sky between stars,
 * and every pair keeps a minimum distance so each one stays tappable.
 */
function timelineX(times: number[]): number[] {
  const n = times.length;
  if (n === 0) return [];
  if (n === 1) return [0.38];
  if (n === 2) return [0.28, 0.62];
  if (n <= 4) return times.map((_, i) => 0.18 + (i / (n - 1)) * 0.64);

  const first = times[0]!;
  const span = times[n - 1]! - first;
  return times.map((t, i) => {
    const even = i / (n - 1);
    const share =
      span > 0 ? EVEN_SHARE * even + (1 - EVEN_SHARE) * ((t - first) / span) : even;
    return 0.06 + share * 0.88;
  });
}

/**
 * Height is decoration. Two slow waves, read only from a star's place in the
 * sequence, so the path drifts like a constellation and never trends up or
 * down. Scores, planets and feedback must not reach this function.
 *
 * Counting from the oldest star means a new session never moves earlier ones.
 */
export function decorativeY(index: number): number {
  const y =
    0.5 +
    0.23 * Math.sin(index * 1.12 + 0.4) +
    0.09 * Math.sin(index * 2.41 + 2.1);
  // Server and browser disagree on the last few digits of a sine.
  return Math.round(y * 1e4) / 1e4;
}

/** Chronological timeline layout. Sessions must be sorted oldest first. */
export function layoutJourneyNodes(sessions: JourneySession[]): JourneyNode[] {
  const xs = timelineX(sessions.map((s) => new Date(s.recordedAt).getTime()));

  return sessions.map((session, i) => ({
    ...session,
    x: xs[i]!,
    y: decorativeY(i),
    size: session.isOrbitCluster
      ? 1.18
      : session.isMilestone
        ? 1.25
        : 0.82 + ((i * 17) % 7) * 0.04,
  }));
}

export function buildMonthAnchors(
  sessions: JourneySession[],
): JourneyMonthAnchor[] {
  const xs = timelineX(sessions.map((s) => new Date(s.recordedAt).getTime()));

  const seen = new Map<string, JourneyMonthAnchor>();
  sessions.forEach((s, i) => {
    const key = monthKey(s.recordedAt);
    if (seen.has(key)) return;
    seen.set(key, {
      key,
      label: monthShort(s.recordedAt),
      longLabel: monthLong(s.recordedAt),
      x: xs[i]!,
    });
  });

  return Array.from(seen.values()).sort((a, b) => a.x - b.x);
}

export function buildJourneyViewModel(
  sessions: JourneySession[],
  opts?: { isPreview?: boolean; filter?: JourneyPlanetFilter },
): JourneyViewModel {
  const filter = opts?.filter ?? "all";
  const sorted = [...sessions].sort(
    (a, b) =>
      new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
  );

  return {
    sessions: sorted,
    nodes: layoutJourneyNodes(sorted),
    monthAnchors: buildMonthAnchors(sorted),
    isEmpty: sorted.length === 0,
    isPreview: Boolean(opts?.isPreview),
    beganAt: sorted[0]?.recordedAt ?? null,
    filter,
  };
}
