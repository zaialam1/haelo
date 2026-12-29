/**
 * Where each streak star lives in the Universe.
 *
 * A star's place depends only on its position in the streak (day 1, day 2, …),
 * never on the date or on anything random, so the sky never rearranges.
 * Each full week completes one seven-star constellation.
 */

export const STARS_PER_CONSTELLATION = 7;

type Point = readonly [x: number, y: number];
type Figure = {
  points: readonly Point[];
  /** Each line joins a star to one that came before it. */
  lines: readonly (readonly [from: number, to: number])[];
};
/** x, y, width, height as a percent of the planet stage. */
type Region = readonly [x: number, y: number, w: number, h: number];

export type StreakStar = {
  index: number;
  /** Percent of the planet stage */
  x: number;
  y: number;
  /** 0.8 to 1.25 */
  size: number;
  /** 0 to 1, used to keep the twinkling out of step */
  phase: number;
};

export type StreakLine = {
  key: string;
  from: number;
  to: number;
};

export type StreakSkyLayout = {
  stars: StreakStar[];
  lines: StreakLine[];
};

const FIGURES: readonly Figure[] = [
  // Dipper
  {
    points: [[0, 0.2], [0.2, 0.05], [0.38, 0.2], [0.57, 0.34], [0.62, 0.78], [0.94, 0.88], [1, 0.42]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 6]],
  },
  // Swan
  {
    points: [[0, 0.12], [0.26, 0.3], [0.5, 0.5], [0.76, 0.7], [1, 0.95], [0.74, 0.08], [0.22, 0.95]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [2, 6]],
  },
  // Kite
  {
    points: [[0.5, 0], [0.14, 0.32], [0.52, 0.62], [0.88, 0.26], [0.62, 0.8], [0.34, 0.88], [0.52, 1]],
    lines: [[0, 1], [1, 2], [2, 3], [0, 3], [2, 4], [4, 5], [5, 6]],
  },
  // Crown
  {
    points: [[0, 0.12], [0.1, 0.55], [0.32, 0.88], [0.56, 1], [0.8, 0.84], [0.95, 0.48], [1, 0]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
  },
  // Mountain path
  {
    points: [[0, 0.4], [0.2, 0.9], [0.42, 0.38], [0.64, 0.95], [0.84, 0.3], [1, 0.72], [0.44, 0]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6]],
  },
  // Heart
  {
    points: [[0.5, 1], [0.12, 0.6], [0.06, 0.2], [0.3, 0], [0.5, 0.28], [0.72, 0], [0.95, 0.32]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [0, 6]],
  },
  // Lyre
  {
    points: [[0.34, 0], [0, 0.26], [0.36, 0.42], [0.3, 0.86], [0.72, 1], [0.8, 0.52], [1, 0.12]],
    lines: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [4, 5], [2, 5], [5, 6]],
  },
  // Bird
  {
    points: [[0, 0.44], [0.26, 0.28], [0.5, 0.5], [0.76, 0.26], [1, 0], [0.7, 0.8], [0.4, 1]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]],
  },
  // Spiral
  {
    points: [[0.5, 0.5], [0.68, 0.36], [0.84, 0.6], [0.62, 0.92], [0.22, 0.88], [0, 0.44], [0.32, 0]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
  },
  // Bloom
  {
    points: [[0.5, 0.52], [0.5, 0], [0.96, 0.32], [0.82, 0.92], [0.2, 0.94], [0.04, 0.34], [0.52, 1]],
    lines: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]],
  },
];

/** Which arrangement of the sky a screen gets. */
export type SkySize = "phone" | "tablet" | "wide";

/**
 * Open sky, clear of planets, My Voice, rewards, and controls.
 * Checked at every supported size by `npm run test:universe-layout`.
 */
export const SKY_REGIONS: Record<SkySize, readonly Region[]> = {
  phone: [
    [3, 3, 30.4, 10.5],
    [40, 4, 26.7, 9.1],
    [38, 17, 24, 14.2],
    [71, 84, 22, 14.2],
    [3, 86, 26, 9.2],
    [40, 84, 26, 9.2],
    [40, 69, 19, 11.4],
    [68, 43, 13.7, 8.2],
    [3, 50, 11, 12.8],
    [87, 50, 10, 12.8],
  ],
  tablet: [
    [28, -1, 19, 18.2],
    [54, -1, 17, 12.3],
    [63, 60, 9.3, 23.2],
    [90, 84, 8.6, 21.3],
    [20, 91, 11.9, 16.6],
    [72, 88, 14, 19.5],
    [32, 67, 9, 19.5],
    [8, 87, 8.5, 19.5],
    [66, 42, 15, 13],
    [45, 77, 14, 11.7],
  ],
  wide: [
    [24, -1, 19, 19],
    [58, -1, 17, 12.9],
    [28, 28, 11, 28.5],
    [61, 28, 11, 28.5],
    [29, 72, 14, 20.3],
    [60, 70, 14, 20.3],
    [2, 43, 9, 20.3],
    [89, 41, 8.5, 20.3],
    [3, 91, 15, 13.6],
    [83, 92, 14, 12.2],
  ],
};

/** A fixed 0 to 1 value for a given star. Same input, same output, forever. */
function fixed(index: number, salt: number): number {
  const v = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const FIGURE_STARS = FIGURES.length * STARS_PER_CONSTELLATION;

function placeStar(index: number, size: SkySize): StreakStar {
  const regions = SKY_REGIONS[size];
  const phase = fixed(index, 3);

  if (index < FIGURE_STARS) {
    const figure = Math.floor(index / STARS_PER_CONSTELLATION);
    const [rx, ry, rw, rh] = regions[figure]!;
    const [px, py] = FIGURES[figure]!.points[index % STARS_PER_CONSTELLATION]!;
    return {
      index,
      x: rx + px * rw,
      y: ry + py * rh,
      size: 0.9 + fixed(index, 1) * 0.35,
      phase,
    };
  }

  // Past ten weeks, every new day adds a small loose star around the figures.
  const [rx, ry, rw, rh] = regions[index % regions.length]!;
  return {
    index,
    x: rx + fixed(index, 5) * rw,
    y: ry + fixed(index, 7) * rh,
    size: 0.5 + fixed(index, 1) * 0.18,
    phase,
  };
}

/** Exactly one star per streak day. */
export function layoutStreakSky(
  streakDays: number,
  size: SkySize,
): StreakSkyLayout {
  const count = Math.max(0, Math.floor(streakDays));
  const stars = Array.from({ length: count }, (_, i) => placeStar(i, size));
  const lines: StreakLine[] = [];

  FIGURES.forEach((figure, f) => {
    const base = f * STARS_PER_CONSTELLATION;
    if (base >= count) return;
    for (const [a, b] of figure.lines) {
      const from = base + a;
      const to = base + b;
      if (from < count && to < count) {
        lines.push({ key: `${from}-${to}`, from, to });
      }
    }
  });

  return { stars, lines };
}

export type StreakSkyMemory = {
  /** Local day the newest star was last celebrated */
  day: string;
  count: number;
};

/**
 * The newest star is celebrated once, on the day it was earned.
 * Refreshing, or finishing more sessions that day, never repeats it.
 */
export function shouldCelebrateStar(
  streakDays: number,
  sessionsToday: number,
  today: string,
  memory: StreakSkyMemory | null,
): boolean {
  if (streakDays < 1 || sessionsToday < 1) return false;
  return memory?.day !== today;
}
