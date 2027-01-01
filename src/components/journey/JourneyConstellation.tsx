"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { planetAccent as basePlanetAccent, planetInkAccent } from "@/lib/journey/mapSession";
import {
  getJourneyNodeVariant,
  type JourneyMonthAnchor,
  type JourneyNode,
} from "@/lib/journey/types";

type JourneyConstellationProps = {
  nodes: JourneyNode[];
  monthAnchors: JourneyMonthAnchor[];
  selectedId: string | null;
  onSelect: (node: JourneyNode) => void;
  /** True when the full journey has zero sessions (not just a filtered empty) */
  journeyEmpty: boolean;
  /** Filtered empty while journey has sessions elsewhere */
  filterEmpty: boolean;
  filterLabel?: string;
};

/** The composition was drawn at this size; everything scales from it. */
const BASE_H = 420;
const BASE_W = 960;
const PAD_X = 56;
const PAD_Y = 48;
/** Stand's violet lifts in dark mode, where it would sink into the sky. */
function planetAccent(planet: JourneyNode["planet"]): string {
  return planet === "stand"
    ? "var(--journey-stand)"
    : basePlanetAccent(planet);
}

/** Room under the stars for month names. */
const FOOT = 60;
/** Closest two dates, or two month names, can sit without touching. */
const DATE_GAP = 52;
const MONTH_GAP = 150;

type Plot = {
  width: number;
  height: number;
  /** Artwork scale (markers, spacing). Text never uses it. */
  scale: number;
  toX: (x: number) => number;
  toY: (y: number) => number;
};

/**
 * One SVG unit is always one CSS pixel, so labels keep their real size on every
 * screen. Only the artwork grows to fill the canvas.
 */
function buildPlot(
  nodes: JourneyNode[],
  viewportWidth: number,
  viewportHeight: number,
  empty: boolean,
): Plot {
  const compact = viewportWidth < 640;
  const height = Math.max(viewportHeight, 280);
  const scale = Math.min(1.55, Math.max(0.9, height / BASE_H));
  const padY = PAD_Y * Math.min(scale, 1.2);
  const toY = (y: number) => padY + y * (height - padY * 2 - FOOT + 12);

  if (empty || nodes.length === 0) {
    const width = Math.max(viewportWidth, 280);
    return { width, height, scale, toX: (x) => x * width, toY };
  }

  const gap = (nodes.length <= 3 ? 160 : 108) * (compact ? 0.72 : scale * 0.8);
  const natural = Math.max(
    compact ? 0 : BASE_W,
    PAD_X * 2 + nodes.length * gap,
  );
  const spread = natural - PAD_X * 2;

  // Only empty lead-in and lead-out space is trimmed.
  const first = Math.min(...nodes.map((n) => n.x));
  const last = Math.max(...nodes.map((n) => n.x));
  const lead = compact ? 72 : 132;
  const used = (last - first) * spread + lead * 2;
  const width = Math.max(viewportWidth, used);
  const offset = lead + (width - used) / 2;

  return {
    width,
    height,
    scale,
    toX: (x) => offset + (x - first) * spread,
    toY,
  };
}

type Point = { x: number; y: number };

/** The path's slope through a star, taken from its neighbours. */
function slopeAt(points: Point[], i: number): number {
  const before = points[Math.max(i - 1, 0)]!;
  const after = points[Math.min(i + 1, points.length - 1)]!;
  return (after.y - before.y) / Math.max(after.x - before.x, 1);
}

/** One stretch of a single smooth line that never doubles back in time. */
function flowSegment(points: Point[], i: number): string {
  const a = points[i]!;
  const b = points[i + 1]!;
  const reach = (b.x - a.x) * 0.36;
  return [
    `M ${a.x} ${a.y}`,
    `C ${a.x + reach} ${a.y + slopeAt(points, i) * reach}`,
    `${b.x - reach} ${b.y - slopeAt(points, i + 1) * reach}`,
    `${b.x} ${b.y}`,
  ].join(" ");
}

/** The whole path as one line, for the soft band of light behind it. */
function flowPath(points: Point[]): string {
  return points
    .slice(0, -1)
    .map((_, i) => {
      const d = flowSegment(points, i);
      return i === 0 ? d : d.slice(d.indexOf("C"));
    })
    .join(" ");
}

/** A fixed 0 to 1 value. Same input, same sky, every visit. */
function fixed(index: number, salt: number): number {
  const v = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

type Dust = Point & { r: number; opacity: number; warm: boolean };

/** Loose stardust gathered around the path. Decoration only. */
function dustAlong(points: Point[]): Dust[] {
  return points.slice(0, -1).flatMap((a, i) => {
    const b = points[i + 1]!;
    const count = Math.min(8, Math.max(3, Math.round((b.x - a.x) / 18)));
    return Array.from({ length: count }, (_, k) => {
      const seed = i * 7 + k;
      const t = (k + fixed(seed, 1)) / count;
      // Denser near the path, thinning outward.
      const spread = (fixed(seed, 2) - 0.5) * (fixed(seed, 3) + 0.25) * 190;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t + spread,
        r: 0.8 + fixed(seed, 4) ** 2 * 2,
        opacity: 0.45 + fixed(seed, 5) * 0.5,
        warm: fixed(seed, 6) > 0.62,
      };
    });
  });
}

/** Many faint layers, so the band fades out instead of ending in an edge. */
const BAND_WIDTHS = [104, 90, 77, 65, 54, 44, 35, 27, 20, 14];

/** Which stars have room for their date underneath. */
function datedStars(points: Point[]): Set<number> {
  const shown = new Set<number>();
  let last = -Infinity;
  points.forEach((p, i) => {
    if (p.x - last < DATE_GAP) return;
    last = p.x;
    shown.add(i);
  });
  return shown;
}

/** Stars arrive left to right, then the rest follow together. */
function enterDelay(index: number): string {
  return `${Math.min(index, 16) * 55}ms`;
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });
}

function truncate(text: string, max = 42): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trim()}…`;
}

function nodeAriaLabel(n: JourneyNode): string {
  const variant = getJourneyNodeVariant(n);
  if (variant === "orbit_cluster") {
    const count = n.orbitResponses?.length ?? 6;
    const title = n.orbitTitle ?? n.prompt;
    return `${title} scenario, completed ${longDate(n.recordedAt)}, ${count} sessions.`;
  }
  if (variant === "orbit") {
    return `${n.planetLabel} scenario session on ${shortDate(n.recordedAt)}: ${truncate(n.prompt, 60)}`;
  }
  return `${n.planetLabel} session on ${shortDate(n.recordedAt)}: ${truncate(n.prompt, 60)}`;
}

/** Soft origin glow for empty / beginning states */
function OriginMarker({
  cx,
  cy,
  label,
}: {
  cx: number;
  cy: number;
  label: string;
}) {
  return (
    <g className="journey-origin" aria-hidden="true">
      <circle
        cx={cx}
        cy={cy}
        r={48}
        fill="none"
        stroke="color-mix(in srgb, var(--violet) 35%, transparent)"
        strokeWidth="1"
        strokeDasharray="3 5"
        opacity="0.55"
        className="journey-origin-orbit"
      />
      <circle
        cx={cx}
        cy={cy}
        r={18}
        fill="color-mix(in srgb, var(--violet) 12%, transparent)"
      />
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill="color-mix(in srgb, var(--violet) 55%, transparent)"
      />
      <text
        x={cx}
        y={cy + 80}
        textAnchor="middle"
        fill="var(--foreground)"
        className="journey-text"
      >
        {label}
      </text>
    </g>
  );
}

export function JourneyConstellation({
  nodes,
  monthAnchors,
  selectedId,
  onSelect,
  journeyEmpty,
  filterEmpty,
  filterLabel,
}: JourneyConstellationProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    scrollLeft: number;
    active: boolean;
  } | null>(null);
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewport, setViewport] = useState({ width: 320, height: 0 });
  const tooltipId = useId();
  const bandId = `${useId()}-band`;
  const measured = viewport.height > 0;
  const {
    width: contentWidth,
    height,
    scale,
    toX,
    toY,
  } = useMemo(
    () =>
      buildPlot(
        nodes,
        viewport.width,
        viewport.height,
        journeyEmpty || filterEmpty,
      ),
    [nodes, viewport.width, viewport.height, journeyEmpty, filterEmpty],
  );

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el) return;
    drag.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      active: false,
    };
    moved.current = false;
  }, []);

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    const state = drag.current;
    if (!el || !state) return;
    const dx = e.clientX - state.startX;
    if (!state.active) {
      if (Math.abs(dx) < 8) return;
      state.active = true;
      moved.current = true;
      setDragging(true);
      el.setPointerCapture(state.pointerId);
    }
    el.scrollLeft = state.scrollLeft - dx;
    setScrollLeft(el.scrollLeft);
  }, []);

  const onPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    const state = drag.current;
    if (el && state?.active && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
    drag.current = null;
    setDragging(false);
  }, []);

  // Track the canvas size, and drift the stars softly with the mouse (desktop).
  // The drift goes straight to CSS variables so moving the mouse never re-renders.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const syncSize = () =>
      setViewport((prev) =>
        prev.width === el.clientWidth && prev.height === el.clientHeight
          ? prev
          : { width: el.clientWidth, height: el.clientHeight },
      );
    syncSize();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncSize)
        : null;
    ro?.observe(el);

    const canDrift = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    ).matches;
    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      el.style.setProperty("--drift-x", nx.toFixed(3));
      el.style.setProperty("--drift-y", ny.toFixed(3));
    };
    if (canDrift) el.addEventListener("mousemove", onMove);
    return () => {
      ro?.disconnect();
      el.removeEventListener("mousemove", onMove);
    };
  }, []);

  const hovered = nodes.find((n) => n.sessionId === hoveredId) ?? null;
  const points = nodes.map((n) => ({ x: toX(n.x), y: toY(n.y) }));
  const dated = datedStars(points);
  const shortMonths = monthAnchors.some(
    (m, i) => i > 0 && toX(m.x) - toX(monthAnchors[i - 1]!.x) < MONTH_GAP,
  );

  function handleNodeKey(
    e: ReactKeyboardEvent<SVGGElement>,
    node: JourneyNode,
  ) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(node);
    }
  }

  const ariaLabel = journeyEmpty
    ? "Empty Journey. Finish a session to add a star."
    : filterEmpty
      ? filterLabel
        ? `No ${filterLabel} sessions in Journey yet.`
        : "No sessions in this Journey view yet."
      : `Journey timeline, oldest to newest. ${nodes.length} session${nodes.length === 1 ? "" : "s"}.`;

  return (
    <section
      className="journey-constellation relative z-10 min-h-0 flex-1 px-3 sm:px-6"
      aria-label="Journey"
    >
      <div
        ref={scrollerRef}
        className="journey-constellation-scroll relative h-full min-h-[280px] overflow-x-auto overflow-y-hidden rounded-[1.75rem] select-none sm:min-h-[360px]"
        style={{
          cursor: dragging ? "grabbing" : "grab",
          border: "1px solid var(--surface-border)",
          boxShadow: "var(--shadow-soft)",
          WebkitOverflowScrolling: "touch",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
      >
        <div className="journey-starfield" aria-hidden="true" />
        <div
          className="journey-starfield-drift pointer-events-none absolute inset-0"
          aria-hidden="true"
        />

        <svg
          width={contentWidth}
          height={height}
          viewBox={`0 0 ${contentWidth} ${height}`}
          className="journey-map relative z-[1] block max-w-none"
          data-ready={measured ? "true" : "false"}
          role="group"
          aria-label={ariaLabel}
        >
          <defs>
            <linearGradient id={bandId} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--violet)" />
              <stop offset="0.35" stopColor="var(--rose)" />
              <stop offset="0.7" stopColor="var(--violet)" />
              <stop offset="1" stopColor="var(--rose)" />
            </linearGradient>
          </defs>

          {/* The map is hidden until its canvas is measured. Drawing it only then
              also keeps dates in the reader's time zone, not the server's. */}
          {measured && !journeyEmpty && !filterEmpty && points.length > 1 ? (
            <g aria-hidden="true" className="journey-band">
              {BAND_WIDTHS.map((width) => (
                <path
                  key={width}
                  d={flowPath(points)}
                  fill="none"
                  stroke={`url(#${bandId})`}
                  strokeWidth={width * Math.min(scale, 1.25)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.026}
                />
              ))}
              {dustAlong(points).map((d, i) => (
                <circle
                  key={i}
                  cx={d.x}
                  cy={d.y}
                  r={d.r}
                  fill={d.warm ? "var(--gold)" : "var(--journey-dust)"}
                  opacity={d.opacity}
                />
              ))}
            </g>
          ) : null}

          {measured &&
            !journeyEmpty &&
            !filterEmpty &&
            monthAnchors.map((m) => (
              <text
                key={m.key}
                x={toX(m.x)}
                y={height - 34}
                textAnchor="middle"
                fill="var(--foreground)"
                className="journey-text journey-text--month"
              >
                {shortMonths ? m.label.slice(0, 3) : m.label}
              </text>
            ))}

          {journeyEmpty ? (
            <OriginMarker
              cx={contentWidth * 0.5}
              cy={height * 0.42}
              label="Finish a session to add a star"
            />
          ) : filterEmpty ? (
            <OriginMarker
              cx={contentWidth * 0.5}
              cy={height * 0.42}
              label={
                filterLabel
                  ? `No ${filterLabel} sessions yet`
                  : "No sessions in this view yet"
              }
            />
          ) : !measured ? null : (
            <>
              {/* Chronological connection paths */}
              {nodes.length > 1
                ? nodes.slice(0, -1).map((n, i) => {
                    const next = nodes[i + 1]!;
                    const d = flowSegment(points, i);
                    const delay = { ["--enter" as string]: enterDelay(i) };
                    return (
                      <g key={`edge-${n.sessionId}-${next.sessionId}`}>
                        <path
                          d={d}
                          fill="none"
                          stroke="color-mix(in srgb, var(--violet) 40%, transparent)"
                          strokeWidth={7}
                          strokeLinecap="round"
                          pathLength={1}
                          className="journey-edge journey-edge--glow"
                          style={delay}
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke="color-mix(in srgb, var(--violet) 72%, var(--rose))"
                          strokeWidth={1.6}
                          strokeLinecap="round"
                          pathLength={1}
                          className="journey-edge"
                          style={delay}
                        />
                      </g>
                    );
                  })
                : null}

              {/* Single-session origin ring */}
              {nodes.length === 1 ? (
                <OriginMarker
                  cx={toX(nodes[0]!.x)}
                  cy={toY(nodes[0]!.y)}
                  label=""
                />
              ) : null}

              {nodes.map((n, index) => {
                const cx = toX(n.x);
                const cy = toY(n.y);
                const variant = getJourneyNodeVariant(n);
                const accent =
                  variant === "orbit_cluster"
                    ? "var(--violet)"
                    : planetAccent(n.planet);
                const r =
                  8.5 *
                  Math.min(scale, 1.35) *
                  n.size *
                  (n.isMilestone
                    ? 1.15
                    : variant === "orbit_cluster"
                      ? 1.08
                      : 1);
                const selected = selectedId === n.sessionId;
                const hoveredNow = hoveredId === n.sessionId;
                const satellites: Array<typeof n.planet | "uncategorized"> =
                  variant === "orbit_cluster"
                    ? (n.orbitPlanets && n.orbitPlanets.length > 0
                        ? n.orbitPlanets
                        : ([
                            "express",
                            "stand",
                            "connect",
                            "explore",
                            "express",
                            "stand",
                          ] as const)
                      ).slice(0, 6)
                    : [];

                return (
                  <g
                    key={n.sessionId}
                    className="journey-node"
                    data-variant={variant}
                    transform={`translate(${cx} ${cy})`}
                    style={{ cursor: "pointer" }}
                    role="button"
                    tabIndex={0}
                    aria-label={nodeAriaLabel(n)}
                    aria-describedby={
                      hoveredNow || selected ? tooltipId : undefined
                    }
                    aria-pressed={selected}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (moved.current) return;
                      onSelect(n);
                    }}
                    onKeyDown={(e) => handleNodeKey(e, n)}
                    onFocus={() => setHoveredId(n.sessionId)}
                    onBlur={() =>
                      setHoveredId((id) => (id === n.sessionId ? null : id))
                    }
                    onMouseEnter={() => setHoveredId(n.sessionId)}
                    onMouseLeave={() =>
                      setHoveredId((id) => (id === n.sessionId ? null : id))
                    }
                  >
                    <g
                      className="journey-node-art"
                      data-lit={selected || hoveredNow ? "true" : "false"}
                      style={{ ["--enter" as string]: enterDelay(index) }}
                    >
                      <circle
                        cx={0}
                        cy={0}
                        r={Math.max(
                          r + (variant === "orbit_cluster" ? 22 : 16),
                          24,
                        )}
                        fill="transparent"
                      />
                      {/* Soft halo — planet-tinted */}
                      <circle
                        cx={0}
                        cy={0}
                        r={r + (selected ? 18 : hoveredNow ? 16 : 10)}
                        fill={accent}
                        opacity={selected ? 0.3 : hoveredNow ? 0.26 : 0.15}
                        style={{ pointerEvents: "none" }}
                        className="journey-node-halo"
                      />

                      {/* Orbit individual: subtle orbital ring */}
                      {variant === "orbit" ? (
                        <circle
                          cx={0}
                          cy={0}
                          r={r + 6.5}
                          fill="none"
                          stroke={accent}
                          strokeWidth="1"
                          opacity={selected || hoveredNow ? 0.55 : 0.35}
                          style={{ pointerEvents: "none" }}
                          className="journey-orbit-ring"
                        />
                      ) : null}

                      {/* Orbit cluster: soft ring + tiny satellites */}
                      {variant === "orbit_cluster" ? (
                        <>
                          <circle
                            cx={0}
                            cy={0}
                            r={r + 10}
                            fill="none"
                            stroke="color-mix(in srgb, var(--violet) 55%, var(--gold))"
                            strokeWidth="1.15"
                            opacity={selected || hoveredNow ? 0.7 : 0.45}
                            style={{ pointerEvents: "none" }}
                            className="journey-orbit-cluster-ring"
                          />
                          {satellites.map((planet, i) => {
                            const angle =
                              -Math.PI / 2 +
                              (i / Math.max(satellites.length, 1)) *
                                Math.PI *
                                2;
                            const dist = r + 10;
                            const sx = Math.cos(angle) * dist;
                            const sy = Math.sin(angle) * dist * 0.72;
                            const satAccent = planetAccent(planet);
                            return (
                              <circle
                                key={`sat-${i}`}
                                cx={sx}
                                cy={sy}
                                r={1.7}
                                fill={satAccent}
                                opacity="0.85"
                                style={{ pointerEvents: "none" }}
                              />
                            );
                          })}
                          {/* Faint internal spokes */}
                          {satellites.slice(0, 3).map((_, i) => {
                            const angle = -Math.PI / 2 + (i / 3) * Math.PI * 2;
                            const dist = r + 8;
                            return (
                              <line
                                key={`spoke-${i}`}
                                x1={0}
                                y1={0}
                                x2={Math.cos(angle) * dist}
                                y2={Math.sin(angle) * dist * 0.72}
                                stroke="color-mix(in srgb, var(--violet) 30%, transparent)"
                                strokeWidth="0.75"
                                opacity="0.5"
                                style={{ pointerEvents: "none" }}
                              />
                            );
                          })}
                        </>
                      ) : null}

                      {/* Planet accent mark (small orbital dot) — skip on cluster */}
                      {variant !== "orbit_cluster" ? (
                        <circle
                          cx={r + 5}
                          cy={-r * 0.35}
                          r={variant === "orbit" ? 1.8 : 2.2}
                          fill={accent}
                          opacity="0.85"
                          style={{ pointerEvents: "none" }}
                        />
                      ) : null}
                      {n.isMilestone ? (
                        <circle
                          cx={0}
                          cy={0}
                          r={r + 7}
                          fill="none"
                          stroke="var(--gold)"
                          strokeWidth="1.4"
                          opacity="0.7"
                          style={{ pointerEvents: "none" }}
                        />
                      ) : null}
                      <circle
                        cx={0}
                        cy={0}
                        r={r + (selected ? 2.5 : 0)}
                        fill={accent}
                        opacity={
                          selected
                            ? 0.95
                            : variant === "orbit_cluster"
                              ? 0.82
                              : 0.88
                        }
                        style={{
                          pointerEvents: "none",
                          filter: `drop-shadow(0 0 ${selected || hoveredNow ? 14 : 7}px color-mix(in srgb, ${accent} ${selected || hoveredNow ? 80 : 50}%, transparent))`,
                        }}
                        className="journey-node-core"
                      />
                      {/* Tiny bright core */}
                      <circle
                        cx={-r * 0.2}
                        cy={-r * 0.25}
                        r={Math.max(1.4, r * 0.28)}
                        fill="color-mix(in srgb, white 70%, transparent)"
                        opacity="0.7"
                        style={{ pointerEvents: "none" }}
                      />
                      <circle
                        cx={0}
                        cy={0}
                        r={r + 12}
                        fill="none"
                        stroke="var(--violet)"
                        strokeWidth="1.75"
                        opacity="0"
                        className="journey-node-focus-ring"
                        style={{ pointerEvents: "none" }}
                      />
                    </g>
                    {dated.has(index) ? (
                      <text
                        y={r + (variant === "orbit_cluster" ? 34 : 29)}
                        textAnchor="middle"
                        fill="var(--foreground)"
                        className="journey-text journey-text--date"
                        style={{ pointerEvents: "none" }}
                        aria-hidden="true"
                      >
                        {shortDate(n.recordedAt)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </>
          )}
        </svg>

        {/* HTML tooltip for hover / focus — accessible text */}
        {hovered && !journeyEmpty && !filterEmpty ? (
          <div
            id={tooltipId}
            role="tooltip"
            className="journey-node-tooltip pointer-events-none absolute z-[2] w-max max-w-[15rem] rounded-2xl px-4 py-3 text-left"
            style={{
              left: Math.min(
                // The tooltip scrolls with the sky, so keep it inside what shows.
                scrollLeft + viewport.width - 252,
                Math.max(scrollLeft + 12, toX(hovered.x) - 110),
              ),
              // Above the star when there is room, otherwise below it.
              ...(toY(hovered.y) > 150
                ? { bottom: viewport.height - toY(hovered.y) + 26 }
                : { top: toY(hovered.y) + 26 }),
              background: "color-mix(in srgb, var(--surface) 94%, transparent)",
              border: "1px solid var(--surface-border)",
              boxShadow: "var(--shadow-soft)",
              color: "var(--foreground)",
            }}
          >
            {getJourneyNodeVariant(hovered) === "orbit_cluster" ? (
              <>
                <p
                  className="text-[0.75rem] font-semibold tracking-[0.06em] uppercase"
                  style={{ color: "var(--gold-ink)" }}
                >
                  Scenario
                  <span className="mx-1.5 opacity-40">·</span>
                  <span style={{ color: "var(--foreground-muted)" }}>
                    {shortDate(hovered.recordedAt)}
                  </span>
                </p>
                <p className="mt-1 text-[0.9375rem] font-medium leading-snug">
                  {hovered.orbitTitle ?? hovered.prompt}
                </p>
                <p
                  className="mt-1 text-[0.8125rem] leading-snug"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  {hovered.orbitResponses?.length ?? 6} sessions
                  {hovered.orbitPlanets && hovered.orbitPlanets.length > 0
                    ? ` · ${hovered.orbitPlanets
                        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
                        .join(" · ")}`
                    : ""}
                </p>
                <p
                  className="mt-1.5 text-[0.8125rem]"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  Click for details
                </p>
              </>
            ) : (
              <>
                <p
                  className="text-[0.75rem] font-semibold tracking-[0.06em] uppercase"
                  style={{ color: planetInkAccent(hovered.planet) }}
                >
                  {hovered.planetLabel}
                  {getJourneyNodeVariant(hovered) === "orbit" ? (
                    <>
                      <span className="mx-1.5 opacity-40">·</span>
                      <span style={{ color: "var(--foreground-muted)" }}>
                        Scenario
                      </span>
                    </>
                  ) : null}
                  <span className="mx-1.5 opacity-40">·</span>
                  <span style={{ color: "var(--foreground-muted)" }}>
                    {shortDate(hovered.recordedAt)}
                  </span>
                </p>
                <p className="mt-1 text-[0.875rem] leading-snug">
                  &ldquo;{truncate(hovered.prompt, 48)}&rdquo;
                </p>
              </>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
