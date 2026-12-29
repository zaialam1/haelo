import type { ReactNode } from "react";
import {
  Cloud,
  Face,
  Islet,
  line,
  PlumpStar,
  Shadow,
  Star,
  StarBloom,
  type Tone,
} from "@/components/cosmetics/spriteKit";

export type SpritePart = "whole" | "back" | "front";

export type ExtraDrawing = {
  tones: readonly Tone[];
  motion: "bob" | "sway" | "drift" | "still";
  draw: (id: string, part: SpritePart) => ReactNode;
};

const RING_BACK = "M5 32A27 9 0 0 1 59 32";
const RING_FRONT = "M59 32A27 9 0 0 1 5 32";

function Ring({
  id,
  part,
  children,
}: {
  id: string;
  part: SpritePart;
  children: (d: string) => ReactNode;
}) {
  return (
    <g transform="rotate(-14 32 32)">
      {part !== "front" ? <g opacity="0.8">{children(RING_BACK)}</g> : null}
      {part === "whole" ? (
        <circle
          cx="32"
          cy="32"
          r="13.5"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
      ) : null}
      {part !== "back" ? children(RING_FRONT) : null}
    </g>
  );
}

function CometBody({
  tailId,
  head,
  blush,
}: {
  tailId: string;
  head: string;
  blush?: string;
}) {
  return (
    <>
      <path
        d="M3 61C14 50 22 36 36 14l15 14C32 39 20 50 3 61Z"
        fill={`url(#${tailId})`}
      />
      <path
        d="M14 61c10-8 20-16 33-26l5-5c-9 15-24 25-38 31ZM3 47C12 40 22 28 33 13l3-1C29 28 17 40 3 47Z"
        fill={`url(#${tailId})`}
        opacity="0.55"
      />
      <circle cx="44" cy="20" r="16" fill={blush ?? "#F6D365"} opacity="0.22" />
      <PlumpStar x={44} y={20} r={14} fill={head} />
      <Face x={44} y={20.4} gap={4.3} scale={0.94} blink={1.1} />
      <Star x={24} y={20} r={3} fill="#F0B2CB" twinkle={0.6} />
    </>
  );
}

export const EXTRA_DRAWINGS: Record<string, ExtraDrawing> = {
  golden_comet: {
    tones: ["gold", "cream"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-goldtail`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#F9DB7C" stopOpacity="0" />
            <stop offset="0.5" stopColor="#F6D365" stopOpacity="0.8" />
            <stop offset="1" stopColor="#FFF6D2" />
          </linearGradient>
        </defs>
        <CometBody
          tailId={`${id}-goldtail`}
          head={`url(#${id}-gold)`}
          blush="#F6D365"
        />
        <Star x={40} y={46} r={2.7} fill="#F9DB7C" twinkle={1.8} />
      </>
    ),
  },
  lavender_comet: {
    tones: ["lavender", "cream"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-lavtail`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#C9B8EA" stopOpacity="0" />
            <stop offset="0.55" stopColor="#A992D6" stopOpacity="0.85" />
            <stop offset="1" stopColor="#F0E8FC" />
          </linearGradient>
        </defs>
        <CometBody
          tailId={`${id}-lavtail`}
          head={`url(#${id}-lavender)`}
          blush="#C9B8EA"
        />
        <Star x={18} y={36} r={2.6} fill="#C9B8EA" twinkle={2.1} />
      </>
    ),
  },
  iridescent_comet: {
    tones: ["rose", "gold", "sky"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-iritail`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#B4D6E6" stopOpacity="0.1" />
            <stop offset="0.4" stopColor="#F0B2CB" />
            <stop offset="0.75" stopColor="#F9DB7C" />
            <stop offset="1" stopColor="#C9B8EA" />
          </linearGradient>
        </defs>
        <CometBody
          tailId={`${id}-iritail`}
          head={`url(#${id}-rose)`}
          blush="#F0B2CB"
        />
        <Star x={12} y={52} r={2.8} fill="#B4D6E6" twinkle={0.4} />
        <Star x={36} y={48} r={2.4} fill="#F9DB7C" twinkle={1.6} />
      </>
    ),
  },
  meteor_shower: {
    tones: ["gold", "rose", "lavender"],
    motion: "drift",
    draw: (id) => (
      <>
        <g fill="none" strokeLinecap="round">
          <path d="M8 18 28 8" stroke="#F9DB7C" strokeWidth="2.4" />
          <path d="M14 32 40 18" stroke="#F0B2CB" strokeWidth="2.1" />
          <path d="M10 48 34 34" stroke="#C9B8EA" strokeWidth="2" />
        </g>
        <PlumpStar x={30} y={7} r={7} fill={`url(#${id}-gold)`} />
        <Face x={30} y={7.3} gap={2.2} scale={0.55} blink={0.4} />
        <circle cx="42" cy="17" r="4.4" fill={`url(#${id}-rose)`} {...line} />
        <circle cx="36" cy="33" r="3.6" fill={`url(#${id}-lavender)`} {...line} />
        <Star x={50} y={12} r={2.6} twinkle={1.2} />
        <Star x={52} y={42} r={2.4} fill="#F0B2CB" twinkle={2} />
      </>
    ),
  },
  northern_lights: {
    tones: ["mint", "rose", "sky", "lavender"],
    motion: "sway",
    draw: (id) => (
      <>
        <path
          d="M4 42c8-18 14-8 20-22 4 12 10 6 16-8 5 14 12 8 20 2"
          fill="none"
          stroke={`url(#${id}-mint)`}
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.9"
        />
        <path
          d="M6 48c10-14 16-6 22-18 5 10 12 4 18-10 6 12 12 6 16 0"
          fill="none"
          stroke={`url(#${id}-rose)`}
          strokeWidth="4.2"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M8 36c8-12 14-4 20-16 5 10 11 4 16-8"
          fill="none"
          stroke={`url(#${id}-sky)`}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.7"
        />
        <Star x={14} y={16} r={2.8} twinkle={0.3} />
        <Star x={50} y={22} r={3.2} fill="#F0B2CB" twinkle={1.7} />
        <Star x={32} y={54} r={2.4} fill="#B2D8B4" twinkle={2.4} />
      </>
    ),
  },
  rose_nebula: {
    tones: ["rose", "cream", "gold"],
    motion: "drift",
    draw: (id) => (
      <>
        <ellipse cx="32" cy="36" rx="30" ry="20" fill="#F0B2CB" opacity="0.22" />
        <Cloud x={44} y={34} scale={0.95} fill={`url(#${id}-rose)`} />
        <Cloud x={18} y={38} scale={0.9} fill={`url(#${id}-cream)`} />
        <Cloud x={32} y={46} scale={1.35} fill={`url(#${id}-rose)`} />
        <Star x={16} y={20} r={3} twinkle={0.5} />
        <Star x={50} y={18} r={3.4} fill="#F9DB7C" twinkle={1.8} />
        <circle cx="32" cy="32" r="5.5" fill={`url(#${id}-gold)`} {...line} />
        <Face x={32} y={32.2} gap={2} scale={0.5} blink={1.1} />
      </>
    ),
  },
  violet_nebula: {
    tones: ["lavender", "plum", "gold", "cream"],
    motion: "drift",
    draw: (id) => (
      <>
        <ellipse cx="32" cy="36" rx="30" ry="21" fill="#7564AC" opacity="0.2" />
        <Cloud x={20} y={34} scale={1} fill={`url(#${id}-lavender)`} />
        <Cloud x={46} y={36} scale={0.92} fill={`url(#${id}-plum)`} />
        <Cloud x={32} y={46} scale={1.4} fill={`url(#${id}-lavender)`} />
        <circle cx="32" cy="30" r="7" fill={`url(#${id}-gold)`} {...line} />
        <Face x={32} y={30.3} gap={2.4} scale={0.58} mood="curious" />
        <Star x={12} y={18} r={2.8} twinkle={0.8} />
        <Star x={52} y={20} r={3} fill="#C9B8EA" twinkle={2.2} />
      </>
    ),
  },
  spiral_galaxy: {
    tones: ["gold", "lavender", "rose", "cream"],
    motion: "sway",
    draw: (id) => (
      <>
        <ellipse cx="32" cy="32" rx="28" ry="16" fill="#C9B8EA" opacity="0.18" />
        <g fill="none" strokeLinecap="round">
          <path
            d="M32 32c8-2 14 4 12 10-6 10-22 8-24-2 0-12 16-20 28-14"
            stroke={`url(#${id}-lavender)`}
            strokeWidth="3.2"
          />
          <path
            d="M32 32c-8 2-12-4-8-10 8-8 22-4 22 6 0 12-16 18-28 10"
            stroke={`url(#${id}-rose)`}
            strokeWidth="2.4"
          />
        </g>
        <circle cx="32" cy="32" r="7.5" fill={`url(#${id}-gold)`} {...line} />
        <Face x={32} y={32.3} gap={2.5} scale={0.6} blink={0.7} />
        <Star x={10} y={18} r={2.6} twinkle={1.1} />
        <Star x={54} y={44} r={2.8} fill="#F0B2CB" twinkle={2} />
      </>
    ),
  },
  dust_cloud: {
    tones: ["gold", "cream", "lavender"],
    motion: "drift",
    draw: (id) => (
      <>
        <ellipse cx="32" cy="36" rx="28" ry="16" fill="#F9DB7C" opacity="0.16" />
        <Cloud x={22} y={34} scale={0.85} fill={`url(#${id}-cream)`} />
        <Cloud x={42} y={38} scale={0.95} fill={`url(#${id}-lavender)`} />
        <g fill="#F6D365">
          <circle cx="16" cy="24" r="1.4" />
          <circle cx="28" cy="20" r="1.1" />
          <circle cx="46" cy="22" r="1.5" />
          <circle cx="50" cy="40" r="1.2" />
          <circle cx="18" cy="44" r="1.3" />
          <circle cx="34" cy="50" r="1.1" />
        </g>
        <Star x={32} y={32} r={3.4} twinkle={0.9} />
      </>
    ),
  },
  star_cluster: {
    tones: ["gold", "rose", "lavender"],
    motion: "drift",
    draw: (id) => (
      <>
        <PlumpStar x={24} y={28} r={10} fill={`url(#${id}-gold)`} />
        <Face x={24} y={28.3} gap={3} scale={0.68} blink={0.5} />
        <PlumpStar x={42} y={24} r={8} fill={`url(#${id}-rose)`} />
        <Face x={42} y={24.2} gap={2.4} scale={0.55} mood="sleepy" />
        <PlumpStar x={34} y={42} r={7.5} fill={`url(#${id}-lavender)`} />
        <Star x={14} y={44} r={3} twinkle={1.4} />
        <Star x={50} y={40} r={2.8} fill="#F0B2CB" twinkle={2.2} />
        <Star x={50} y={12} r={2.4} twinkle={0.3} />
      </>
    ),
  },
  cosmic_butterfly: {
    tones: ["lavender", "rose", "gold", "sky"],
    motion: "bob",
    draw: (id) => (
      <>
        <path
          d="M32 30c-14-16-26-8-22 6 3 10 14 12 22 4"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <path
          d="M32 30c14-16 26-8 22 6-3 10-14 12-22 4"
          fill={`url(#${id}-rose)`}
          {...line}
        />
        <path
          d="M32 34c-10 8-16 16-10 20 6 2 10-4 10-12"
          fill={`url(#${id}-sky)`}
          {...line}
        />
        <path
          d="M32 34c10 8 16 16 10 20-6 2-10-4-10-12"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <ellipse cx="32" cy="34" rx="3.2" ry="10" fill={`url(#${id}-gold)`} {...line} />
        <Face x={32} y={28} gap={2.2} scale={0.55} blink={1.4} />
        <circle cx="18" cy="28" r="2.2" fill="#F9DB7C" />
        <circle cx="46" cy="28" r="2.2" fill="#F9DB7C" />
        <path d="M30 20c-2-6-6-8-8-8M34 20c2-6 6-8 8-8" fill="none" stroke="#6A5896" strokeWidth="1.2" />
      </>
    ),
  },
  floating_crystal: {
    tones: ["sky", "lavender", "gold", "cream"],
    motion: "drift",
    draw: (id) => (
      <>
        <path
          d="M32 6 48 22 40 54H24L16 22Z"
          fill={`url(#${id}-sky)`}
          {...line}
        />
        <path d="M32 6 40 22H24Z" fill={`url(#${id}-cream)`} opacity="0.8" />
        <path d="M24 22 32 54 16 22Z" fill={`url(#${id}-lavender)`} opacity="0.7" />
        <path d="M40 22 48 22 32 54Z" fill={`url(#${id}-gold)`} opacity="0.35" />
        <Star x={32} y={28} r={3.2} twinkle={0.6} />
        <Star x={14} y={40} r={2.4} fill="#C9B8EA" twinkle={1.8} />
        <Star x={50} y={36} r={2.6} twinkle={2.3} />
      </>
    ),
  },
  shooting_trail: {
    tones: ["gold", "rose", "cream"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-shoot`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#F0B2CB" stopOpacity="0" />
            <stop offset="0.6" stopColor="#F9DB7C" />
            <stop offset="1" stopColor="#FFF6D2" />
          </linearGradient>
        </defs>
        <path
          d="M4 52C18 44 30 30 48 12"
          fill="none"
          stroke={`url(#${id}-shoot)`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M10 58C22 50 34 36 50 18"
          fill="none"
          stroke="#F0B2CB"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.6"
        />
        <PlumpStar x={50} y={14} r={11} fill={`url(#${id}-gold)`} />
        <Face x={50} y={14.3} gap={3.2} scale={0.72} blink={0.9} />
        <Star x={22} y={36} r={2.6} fill="#F0B2CB" twinkle={1.5} />
      </>
    ),
  },
  asteroid_cluster: {
    tones: ["plum", "lavender", "stem", "gold"],
    motion: "drift",
    draw: (id) => (
      <>
        <ellipse cx="22" cy="36" rx="12" ry="10" fill={`url(#${id}-plum)`} {...line} />
        <ellipse cx="42" cy="28" rx="10" ry="8.5" fill={`url(#${id}-lavender)`} {...line} />
        <ellipse cx="38" cy="46" rx="9" ry="7.5" fill={`url(#${id}-stem)`} {...line} />
        <circle cx="18" cy="34" r="2.2" fill="#55457F" opacity="0.45" />
        <circle cx="26" cy="40" r="1.6" fill="#55457F" opacity="0.4" />
        <circle cx="40" cy="26" r="1.8" fill="#6A5896" opacity="0.4" />
        <circle cx="36" cy="46" r="1.5" fill="#8A7350" opacity="0.4" />
        <Star x={50} y={16} r={2.6} twinkle={1.1} />
        <Star x={12} y={20} r={2.2} fill="#C9B8EA" twinkle={2} />
      </>
    ),
  },
  celestial_lantern: {
    tones: ["gold", "rose", "cream", "plum"],
    motion: "bob",
    draw: (id) => (
      <>
        <path d="M32 6v6" stroke="#6A5896" strokeWidth="1.4" />
        <path
          d="M22 16h20l-2 28c0 3-16 3-16 0Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <path d="M21 16h22v4H21Z" fill={`url(#${id}-plum)`} {...line} />
        <path d="M23 46h18v4H23Z" fill={`url(#${id}-rose)`} {...line} />
        <ellipse
          cx="32"
          cy="32"
          rx="7"
          ry="9"
          fill={`url(#${id}-gold)`}
          className="sprite-glow"
        />
        <Face x={32} y={32} gap={2.6} scale={0.62} blink={1.6} />
        <Star x={14} y={22} r={2.6} twinkle={0.4} />
        <Star x={50} y={28} r={2.8} fill="#F0B2CB" twinkle={1.9} />
      </>
    ),
  },
  star_cat: {
    tones: ["cream", "lavender", "gold", "rose"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={11} />
        <path d="M18 22 22 8l8 10M46 22 42 8l-8 10" fill={`url(#${id}-lavender)`} {...line} />
        <ellipse cx="32" cy="34" rx="16" ry="14" fill={`url(#${id}-cream)`} {...line} />
        <Face x={32} y={34} gap={5} scale={0.9} blink={0.8} />
        <path d="M24 46c4 6 12 6 16 0" fill={`url(#${id}-lavender)`} {...line} />
        <circle cx="32" cy="48" r="3.2" fill={`url(#${id}-gold)`} {...line} />
        <Star x={32} y={48} r={2.2} />
        <path d="M46 40c8 2 10 8 6 12" fill="none" stroke="#A992D6" strokeWidth="2.2" />
      </>
    ),
  },
  moss_turtle: {
    tones: ["mint", "stem", "cream", "gold"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={13} />
        <ellipse cx="32" cy="36" rx="16" ry="12" fill={`url(#${id}-mint)`} {...line} />
        <path d="M20 36h24M32 24v24M24 28l16 16M40 28 24 44" stroke="#84B48C" strokeWidth="1" opacity="0.7" />
        <circle cx="32" cy="22" r="7" fill={`url(#${id}-cream)`} {...line} />
        <Face x={32} y={22.2} gap={2.6} scale={0.62} blink={1.2} />
        <ellipse cx="16" cy="40" rx="4" ry="3" fill={`url(#${id}-stem)`} {...line} />
        <ellipse cx="48" cy="40" rx="4" ry="3" fill={`url(#${id}-stem)`} {...line} />
        <StarBloom x={32} y={34} r={5} fill={`url(#${id}-gold)`} petals={4} />
      </>
    ),
  },
  paper_crane: {
    tones: ["cream", "rose", "gold", "lavender"],
    motion: "sway",
    draw: (id) => (
      <>
        <path d="M32 18 10 34l22 6 22-6Z" fill={`url(#${id}-cream)`} {...line} />
        <path d="M32 18 32 46 10 34Z" fill={`url(#${id}-lavender)`} opacity="0.7" />
        <path d="M32 18 54 34 32 28Z" fill={`url(#${id}-rose)`} opacity="0.75" />
        <path d="M32 28 38 14l8 4Z" fill={`url(#${id}-gold)`} {...line} />
        <path d="M32 46 28 56h8Z" fill={`url(#${id}-rose)`} {...line} />
        <circle cx="36" cy="18" r="1.4" fill="#4A3B73" />
      </>
    ),
  },
  petal_ring: {
    tones: ["rose", "gold", "lavender"],
    motion: "still",
    draw: (id, part) => (
      <Ring id={id} part={part}>
        {(d) => (
          <>
            <path d={d} fill="none" stroke={`url(#${id}-rose)`} strokeWidth="5" />
            <path d={d} fill="none" stroke="#F9DB7C" strokeWidth="1.4" strokeDasharray="2 5" />
          </>
        )}
      </Ring>
    ),
  },
  ice_ring: {
    tones: ["sky", "cream", "lavender"],
    motion: "still",
    draw: (id, part) => (
      <Ring id={id} part={part}>
        {(d) => (
          <>
            <path d={d} fill="none" stroke={`url(#${id}-sky)`} strokeWidth="5.2" />
            <path d={d} fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.8" />
          </>
        )}
      </Ring>
    ),
  },
  blossom_moon: {
    tones: ["cream", "rose", "gold", "lavender"],
    motion: "drift",
    draw: (id) => (
      <>
        <path
          d="M40 10a22 22 0 1 0 10 40 16 16 0 1 1-10-40Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <Face x={28} y={32} gap={4} scale={0.8} mood="sleepy" />
        <StarBloom x={46} y={16} r={7} fill={`url(#${id}-rose)`} />
        <StarBloom x={50} y={26} r={5} fill={`url(#${id}-lavender)`} petals={4} />
        <Star x={18} y={18} r={2.6} twinkle={1} />
      </>
    ),
  },
  lantern_moon: {
    tones: ["cream", "gold", "rose", "plum"],
    motion: "drift",
    draw: (id) => (
      <>
        <path
          d="M38 8a22 22 0 1 0 12 40 16 16 0 1 1-12-40Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <Face x={26} y={32} gap={4} scale={0.78} blink={0.6} />
        <path d="M48 22v4" stroke="#6A5896" strokeWidth="1.2" />
        <path d="M43 26h10l-1 12H44Z" fill={`url(#${id}-gold)`} {...line} />
        <ellipse cx="48" cy="32" rx="2.4" ry="3.2" fill="#FFF6D2" className="sprite-glow" />
        <Star x={16} y={16} r={2.5} twinkle={1.4} />
      </>
    ),
  },
  moonflower: {
    tones: ["cream", "lavender", "gold", "mint", "stem"],
    motion: "sway",
    draw: (id) => (
      <>
        <Islet id={id} />
        <path d="M32 50V28" stroke="#84B48C" strokeWidth="1.6" />
        <StarBloom x={32} y={24} r={12} fill={`url(#${id}-cream)`} petals={6} />
        <circle cx="32" cy="24" r="3.4" fill={`url(#${id}-gold)`} />
        <path d="M32 38c-8 0-10 6-8 8" fill={`url(#${id}-mint)`} {...line} />
      </>
    ),
  },
  observatory: {
    tones: ["cream", "lavender", "gold", "plum", "mint"],
    motion: "still",
    draw: (id) => (
      <>
        <Islet id={id} />
        <path d="M20 50V34h24v16Z" fill={`url(#${id}-cream)`} {...line} />
        <path d="M18 34c0-12 28-12 28 0Z" fill={`url(#${id}-lavender)`} {...line} />
        <rect x="29" y="38" width="6" height="12" rx="1" fill={`url(#${id}-gold)`} {...line} />
        <circle cx="32" cy="28" r="3.2" fill={`url(#${id}-gold)`} {...line} />
        <Star x={32} y={16} r={2.6} twinkle={0.8} />
      </>
    ),
  },
  crystal_cottage: {
    tones: ["cream", "sky", "rose", "gold", "mint"],
    motion: "still",
    draw: (id) => (
      <>
        <Islet id={id} />
        <path d="M18 50V32h28v18Z" fill={`url(#${id}-cream)`} {...line} />
        <path d="M16 32 32 16 48 32Z" fill={`url(#${id}-sky)`} {...line} />
        <path d="M32 16 40 24H24Z" fill={`url(#${id}-gold)`} opacity="0.7" />
        <rect x="28" y="38" width="8" height="12" rx="1.2" fill={`url(#${id}-rose)`} {...line} />
        <circle cx="22" cy="38" r="2.4" fill={`url(#${id}-gold)`} />
        <Star x={32} y={12} r={2.4} twinkle={1.3} />
      </>
    ),
  },
};
