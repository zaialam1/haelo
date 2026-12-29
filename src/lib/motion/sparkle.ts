import { prefersReducedMotion } from "@/lib/motion/preferences";

const COLORS = ["#F6D365", "#E8A0BF", "#B9A6E2", "#FFF1C2"];
const STAR =
  "polygon(50% 0%, 59% 41%, 100% 50%, 59% 59%, 50% 100%, 41% 59%, 0% 50%, 41% 41%)";

type Point = { x: number; y: number };

export function centerOf(el: Element): Point {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function spark(at: Point, size: number, color: string) {
  const el = document.createElement("span");
  el.setAttribute("aria-hidden", "true");
  el.dataset.spark = "";
  Object.assign(el.style, {
    position: "fixed",
    left: `${at.x - size / 2}px`,
    top: `${at.y - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    background: color,
    clipPath: STAR,
    pointerEvents: "none",
    zIndex: "80",
  });
  document.body.appendChild(el);
  return el;
}

/** Runs an animation and always removes the element afterwards. */
async function play(
  el: HTMLElement,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  try {
    await el.animate(frames, { fill: "both", ...options }).finished;
  } catch {
    // Cancelled: nothing to finish.
  } finally {
    el.remove();
  }
}

/** One small burst. Purely visual, gone in under a second. */
export function burstSparkles(
  at: Point,
  { count = 10, reach = 54 }: { count?: number; reach?: number } = {},
) {
  if (prefersReducedMotion()) return;
  for (let i = 0; i < Math.min(count, 18); i += 1) {
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const distance = reach * (0.6 + Math.random() * 0.5);
    const el = spark(at, 7 + Math.random() * 8, COLORS[i % COLORS.length]!);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    void play(
      el,
      [
        { transform: "translate(0, 0) scale(0.2)", opacity: 0 },
        {
          transform: `translate(${x * 0.6}px, ${y * 0.6}px) scale(1)`,
          opacity: 1,
          offset: 0.35,
        },
        {
          transform: `translate(${x}px, ${y + 8}px) scale(0) rotate(60deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 640 + Math.random() * 220,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    );
  }
}

/** Sends a few sparks from one place to another. Resolves on first arrival. */
export function flySparkles(from: Point, to: Point, count = 7): Promise<void> {
  if (prefersReducedMotion()) return Promise.resolve();
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const flights = Array.from({ length: count }, (_, i) => {
    const el = spark(from, 9 + (i % 3) * 3, i % 3 === 1 ? "#B9A6E2" : "#F6D365");
    const side = (i - (count - 1) / 2) * 9;
    return play(
      el,
      [
        { transform: "translate(0, 0) scale(0.3)", opacity: 0 },
        {
          transform: `translate(${dx * 0.4 + side}px, ${dy * 0.4 - 38 - Math.abs(side)}px) scale(1.1)`,
          opacity: 1,
          offset: 0.45,
        },
        { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.9 },
      ],
      {
        duration: 760,
        delay: i * 60,
        easing: "cubic-bezier(0.45, 0, 0.35, 1)",
      },
    );
  });
  return Promise.race(flights);
}

/** True once per key in this tab, so a refresh never replays a celebration. */
export function firstTimeFor(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === null;
  } catch {
    return false;
  }
}

export function rememberPlayed(key: string) {
  try {
    sessionStorage.setItem(key, "1");
  } catch {
    // Private browsing: it may play again, nothing else changes.
  }
}
