import type { OrbitRegionDefinition, OrbitRegionKey } from "./types";

export const ORBIT_REGIONS: readonly OrbitRegionDefinition[] = [
  {
    key: "friendships_people",
    title: "Friendships & People",
    description: "Friends, closeness, conflict, and feeling like yourself with people.",
    sortOrder: 1,
  },
  {
    key: "speaking_up",
    title: "Speaking Up",
    description: "Boundaries, asking, disagreement, and trusting your own voice.",
    sortOrder: 2,
  },
  {
    key: "figuring_things_out",
    title: "Figuring Things Out",
    description: "Decisions, identity, change, and what you actually want.",
    sortOrder: 3,
  },
  {
    key: "putting_yourself_out_there",
    title: "Putting Yourself Out There",
    description: "Sharing ideas, walking into new rooms, and taking a chance.",
    sortOrder: 4,
  },
  {
    key: "life_in_a_digital_world",
    title: "Life in a Digital World",
    description: "Social media, comparison, online friendships, and being yourself.",
    sortOrder: 5,
  },
] as const;

export const ORBIT_REGION_KEYS = ORBIT_REGIONS.map((r) => r.key);

export function isOrbitRegionKey(value: string): value is OrbitRegionKey {
  return (ORBIT_REGION_KEYS as readonly string[]).includes(value);
}

export function getOrbitRegion(
  key: OrbitRegionKey,
): OrbitRegionDefinition | undefined {
  return ORBIT_REGIONS.find((r) => r.key === key);
}
