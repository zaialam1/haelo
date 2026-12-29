"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Hard limits, so the sky stays light on any device. */
const MAX_STARS_WIDE = 110;
const MAX_STARS_COMPACT = 56;
const MAX_SPARKLES = 48;
const MAX_DPR = 2;
/** The idle sky only needs a gentle frame rate. */
const IDLE_FRAME_MS = 40;

type Star = {
  x: number;
  y: number;
  r: number;
  base: number;
  speed: number;
  phase: number;
  depth: number;
  tint: number;
};

type Sparkle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  glow: number;
  born: number;
  life: number;
  spin: number;
  tint: number;
};

type Comet = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  born: number;
  life: number;
};

const LIGHT = {
  stars: ["#ffffff", "#ffffff", "#fff3cf", "#fbd9e6"],
  sparkles: ["#f1c64a", "#de8fb2", "#8f7cc4", "#f6d365"],
  comet: "255, 255, 255",
};
const DARK = {
  stars: ["#fff8f0", "#f5efe8", "#f6d365", "#b5a6e0"],
  sparkles: ["#f6d365", "#e8a0bf", "#cfc3f0", "#fff8f0"],
  comet: "255, 248, 240",
};

/** Seeded, so the ambient stars also stay where they were. */
function makeStars(count: number): Star[] {
  let seed = 20260513;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => ({
    x: next(),
    y: next(),
    r: 0.6 + next() * next() * 1.7,
    base: 0.35 + next() * 0.45,
    speed: 0.35 + next() * 0.8,
    phase: next() * Math.PI * 2,
    depth: 0.25 + next() * 0.75,
    tint: Math.floor(next() * 4),
  }));
}

/** Four soft points, the same star used across Halo. */
function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.16, -size * 0.16, size, 0);
  ctx.quadraticCurveTo(size * 0.16, size * 0.16, 0, size);
  ctx.quadraticCurveTo(-size * 0.16, size * 0.16, -size, 0);
  ctx.quadraticCurveTo(-size * 0.16, -size * 0.16, 0, -size);
  ctx.fill();
  ctx.restore();
}

function fit(canvas: HTMLCanvasElement, w: number, h: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/**
 * The living sky behind the Universe: soft gradients, twinkling stars, an
 * occasional shooting star, and a cursor trail for mouse users.
 * Purely decorative. It never receives pointer events.
 */
export function UniverseSky({ children }: { children?: ReactNode }) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLCanvasElement>(null);
  const trailRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const backdrop = backdropRef.current;
    const sky = skyRef.current;
    const trail = trailRef.current;
    const skyCtx = sky?.getContext("2d");
    const trailCtx = trail?.getContext("2d");
    if (!backdrop || !sky || !trail || !skyCtx || !trailCtx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");

    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    const sparkles: Sparkle[] = [];
    let comet: Comet | null = null;
    let nextComet = performance.now() + 5000 + Math.random() * 6000;
    let frame = 0;
    let lastDraw = 0;
    let trailDirty = false;
    let palette = LIGHT;
    let lastX = 0;
    let lastY = 0;
    let hasLast = false;
    // Drift eases toward the mouse instead of snapping to it.
    let targetX = 0;
    let targetY = 0;
    let driftX = 0;
    let driftY = 0;

    const readPalette = () => {
      palette = document.documentElement.classList.contains("dark")
        ? DARK
        : LIGHT;
    };

    const drawSky = (now: number) => {
      skyCtx.clearRect(0, 0, width, height);
      const t = now / 1000;
      for (const s of stars) {
        const twinkle = still.matches
          ? 0.8
          : 0.62 + 0.38 * Math.sin(t * s.speed + s.phase);
        skyCtx.globalAlpha = s.base * twinkle + 0.1;
        skyCtx.fillStyle = palette.stars[s.tint]!;
        const x = s.x * width + driftX * s.depth * 14;
        const y = s.y * height + driftY * s.depth * 10;
        if (s.r > 1.5) {
          drawSparkle(skyCtx, x, y, s.r * 2.6, 0);
        } else {
          skyCtx.beginPath();
          skyCtx.arc(x, y, s.r, 0, Math.PI * 2);
          skyCtx.fill();
        }
      }

      if (comet) {
        const p = (now - comet.born) / comet.life;
        if (p >= 1) {
          comet = null;
        } else {
          const ease = p * (2 - p);
          const x = comet.x + comet.dx * ease;
          const y = comet.y + comet.dy * ease;
          const tail = 0.26 * Math.sin(Math.PI * p);
          const tx = x - comet.dx * tail;
          const ty = y - comet.dy * tail;
          const fade = Math.sin(Math.PI * p);
          const line = skyCtx.createLinearGradient(x, y, tx, ty);
          line.addColorStop(0, `rgba(${palette.comet}, ${0.95 * fade})`);
          line.addColorStop(0.3, `rgba(246, 211, 101, ${0.5 * fade})`);
          line.addColorStop(1, `rgba(${palette.comet}, 0)`);
          skyCtx.globalAlpha = 1;
          skyCtx.strokeStyle = line;
          skyCtx.lineWidth = 2;
          skyCtx.lineCap = "round";
          skyCtx.beginPath();
          skyCtx.moveTo(x, y);
          skyCtx.lineTo(tx, ty);
          skyCtx.stroke();
          skyCtx.fillStyle = `rgba(${palette.comet}, ${fade})`;
          drawSparkle(skyCtx, x, y, 5, 0);
        }
      }
      skyCtx.globalAlpha = 1;
    };

    const drawTrail = (now: number) => {
      trailCtx.clearRect(0, 0, width, height);
      for (let i = sparkles.length - 1; i >= 0; i -= 1) {
        const s = sparkles[i]!;
        const p = (now - s.born) / s.life;
        if (p >= 1) {
          sparkles.splice(i, 1);
          continue;
        }
        const seconds = (now - s.born) / 1000;
        trailCtx.globalAlpha = s.glow * (1 - p) * (1 - p);
        trailCtx.fillStyle = palette.sparkles[s.tint]!;
        drawSparkle(
          trailCtx,
          s.x + s.vx * seconds,
          s.y + s.vy * seconds,
          s.size * (1 - p * 0.55),
          s.spin * seconds,
        );
      }
      trailCtx.globalAlpha = 1;
      trailDirty = sparkles.length > 0;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);

      const moving =
        Math.abs(targetX - driftX) + Math.abs(targetY - driftY) > 0.002;
      if (moving) {
        driftX += (targetX - driftX) * 0.06;
        driftY += (targetY - driftY) * 0.06;
        backdrop.style.setProperty("--drift-x", driftX.toFixed(3));
        backdrop.style.setProperty("--drift-y", driftY.toFixed(3));
      }

      if (!comet && now > nextComet) {
        const fromLeft = Math.random() > 0.5;
        const reach = Math.min(width * 0.34, 420);
        comet = {
          x: width * (fromLeft ? 0.1 + Math.random() * 0.4 : 0.5 + Math.random() * 0.4),
          y: height * (0.1 + Math.random() * 0.22),
          dx: fromLeft ? reach : -reach,
          dy: reach * (0.32 + Math.random() * 0.2),
          born: now,
          life: 1150,
        };
        nextComet = now + 11000 + Math.random() * 14000;
      }

      if (moving || comet || now - lastDraw > IDLE_FRAME_MS) {
        drawSky(now);
        lastDraw = now;
      }
      if (sparkles.length > 0 || trailDirty) drawTrail(now);
    };

    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    /** Runs only while the page is visible and motion is welcome. */
    const sync = () => {
      stop();
      if (still.matches) {
        sparkles.length = 0;
        comet = null;
        driftX = driftY = targetX = targetY = 0;
        backdrop.style.removeProperty("--drift-x");
        backdrop.style.removeProperty("--drift-y");
        trailCtx.clearRect(0, 0, width, height);
        drawSky(0);
        return;
      }
      if (!document.hidden) {
        nextComet = Math.max(nextComet, performance.now() + 3000);
        frame = requestAnimationFrame(tick);
      }
    };

    const resize = () => {
      width = backdrop.clientWidth;
      height = backdrop.clientHeight;
      fit(sky, width, height);
      fit(trail, width, height);
      const want = Math.min(
        width < 640 ? MAX_STARS_COMPACT : MAX_STARS_WIDE,
        Math.round((width * height) / 9000),
      );
      if (stars.length !== want) stars = makeStars(want);
      drawSky(performance.now());
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !mouse.matches || still.matches) return;
      const rect = backdrop.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      targetX = -((x / Math.max(width, 1)) * 2 - 1);
      targetY = -((y / Math.max(height, 1)) * 2 - 1);

      if (!hasLast) {
        hasLast = true;
        lastX = x;
        lastY = y;
        return;
      }
      const travelled = Math.hypot(x - lastX, y - lastY);
      if (travelled < 15) return;
      const count = Math.min(3, Math.ceil(travelled / 34));
      const now = performance.now();
      for (let i = 0; i < count; i += 1) {
        if (sparkles.length >= MAX_SPARKLES) sparkles.shift();
        const along = (i + Math.random()) / count;
        const big = Math.random() > 0.8;
        sparkles.push({
          x: lastX + (x - lastX) * along + (Math.random() - 0.5) * 12,
          y: lastY + (y - lastY) * along + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 16,
          vy: 5 + Math.random() * 18,
          size: big ? 7 + Math.random() * 3 : 2.8 + Math.random() * 3.2,
          glow: 0.6 + Math.random() * 0.4,
          born: now,
          life: 480 + Math.random() * 520,
          spin: (Math.random() - 0.5) * 1.6,
          tint: Math.floor(Math.random() * 4),
        });
      }
      lastX = x;
      lastY = y;
    };

    const onLeave = () => {
      hasLast = false;
      targetX = 0;
      targetY = 0;
    };

    const onTheme = () => {
      readPalette();
      drawSky(performance.now());
    };

    readPalette();
    resize();
    sync();

    const ro = new ResizeObserver(resize);
    ro.observe(backdrop);
    const themeWatch = new MutationObserver(onTheme);
    themeWatch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);
    still.addEventListener("change", sync);

    return () => {
      stop();
      ro.disconnect();
      themeWatch.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
      still.removeEventListener("change", sync);
    };
  }, []);

  return (
    <>
      <div
        ref={backdropRef}
        className="universe-backdrop pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="universe-aurora universe-aurora--violet" aria-hidden="true" />
        <div className="universe-aurora universe-aurora--rose" aria-hidden="true" />
        <div className="universe-aurora universe-aurora--gold" aria-hidden="true" />
        <canvas
          ref={skyRef}
          className="absolute inset-0 size-full"
          aria-hidden="true"
        />
        {children}
      </div>
      <canvas
        ref={trailRef}
        className="pointer-events-none absolute inset-0 z-[25] size-full"
        aria-hidden="true"
      />
    </>
  );
}
