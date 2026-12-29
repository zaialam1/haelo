/**
 * Where earned rewards sit in the Universe.
 *
 * Percentages of the planet stage, the same space the planets use, so rewards
 * and planets keep their distance as the screen changes. Some sit just past the
 * stage edge, in open sky. `npm run test:universe-layout` checks every spot at
 * every supported size, so run it after moving anything.
 */
type Point = readonly [x: number, y: number];
export type Spot = {
  /** Below 640px */
  phone: Point;
  /** 640px to 1023px */
  tablet: Point;
  wide: Point;
};

export const REWARD_SPOTS: Record<string, Spot> = {
  first_orbit_moon: { phone: [72, 9], tablet: [66, 17], wide: [62, 19] },
  weekly_triad: { phone: [5, 18], tablet: [24, 0], wide: [46, 14] },
  four_winds: { phone: [95, 36], tablet: [51, 21], wide: [55, 0] },
  stand_lantern: { phone: [90, 28], tablet: [96, 28], wide: [90, 26] },
  connect_thread: { phone: [12, 67], tablet: [7, 65], wide: [28, 65] },
  explore_compass: { phone: [88, 67], tablet: [94, 69], wide: [89, 68] },
  express_flare: { phone: [8, 25], tablet: [4, 25], wide: [25, 25] },
  experiment_spark: { phone: [73, 102], tablet: [36, 92], wide: [56, 76] },
  first_evolution_bloom: { phone: [13, 100], tablet: [63, 100], wide: [59, 99] },
  voice_25: { phone: [84, 102], tablet: [4, 35], wide: [3, 32] },
  voice_50: { phone: [95, 103], tablet: [96, 79], wide: [97, 68] },
  region_friendships_people: { phone: [27, 102], tablet: [5, 75], wide: [3, 70] },
  region_speaking_up: { phone: [29, 47], tablet: [96, 60], wide: [77, 105] },
  region_figuring_things_out: { phone: [95, 45], tablet: [4, 95], wide: [24, 105] },
  region_putting_yourself_out_there: { phone: [35, 87], tablet: [94, 50], wide: [68, 102] },
};

/** Homes for scenario rewards, filled in the order they were earned. */
export const SCENARIO_SPOTS: readonly Spot[] = [
  { phone: [5, 107], tablet: [4, 106], wide: [67, 63] },
  { phone: [5, -1], tablet: [31, 45], wide: [40, 100] },
  { phone: [14, 45], tablet: [30, 24], wide: [12, 84] },
  { phone: [95, 0], tablet: [4, 85], wide: [9, 8] },
  { phone: [93, 14], tablet: [5, 45], wide: [21, 0] },
  { phone: [10, 81], tablet: [95, 8], wide: [76, 46] },
  { phone: [95, 79], tablet: [85, 44], wide: [97, 85] },
  { phone: [85, 6], tablet: [69, 31], wide: [72, 21] },
  { phone: [20, 52], tablet: [18, 51], wide: [38, 65] },
  { phone: [5, 40], tablet: [14, 7], wide: [25, 45] },
  { phone: [5, 74], tablet: [96, 40], wide: [32, 102] },
  { phone: [5, 32], tablet: [4, 55], wide: [97, 34] },
  { phone: [95, 21], tablet: [30, 35], wide: [91, 9] },
  { phone: [95, 7], tablet: [95, 18], wide: [89, 85] },
];
