import { useId, type ReactNode } from "react";
import type { CosmeticVisualId } from "@/lib/cosmetics/types";
import { EXTRA_DRAWINGS } from "@/components/cosmetics/extraSprites";
import {
  Cloud,
  Face,
  INK,
  Islet,
  line,
  Mushroom,
  PlumpStar,
  Shadow,
  Star,
  StarBloom,
  Tones,
  type Tone,
} from "@/components/cosmetics/spriteKit";

/** Rings wrap a planet, so they can be drawn as the half behind or in front. */
export type SpritePart = "whole" | "back" | "front";

type CosmeticSpriteProps = {
  visual: CosmeticVisualId;
  size?: number;
  className?: string;
  part?: SpritePart;
};

type Motion = "bob" | "sway" | "drift" | "still";

type Drawing = {
  tones: readonly Tone[];
  motion: Motion;
  draw: (id: string, part: SpritePart) => ReactNode;
};

const RING_BACK = "M5 32A27 9 0 0 1 59 32";
const RING_FRONT = "M59 32A27 9 0 0 1 5 32";

/** A band around a planet. Shown whole, it gets a small planet to wrap. */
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

const DRAWINGS: Record<CosmeticVisualId, Drawing> = {
  ...(EXTRA_DRAWINGS as Record<CosmeticVisualId, Drawing>),
  /* ——— Companions ——— */

  alien_soft: {
    tones: ["lavender", "gold"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={10} />
        <g fill="none" stroke="#A992D6" strokeWidth="2.2" strokeLinecap="round">
          <path d="M25 17c-1-5-3-7-6-8" />
          <path d="M39 17c1-5 3-7 6-8" />
        </g>
        <circle cx="18" cy="8.6" r="5.4" fill="#F6D365" opacity="0.28" />
        <circle cx="46" cy="8.6" r="5.4" fill="#F6D365" opacity="0.28" />
        <circle cx="18" cy="8.6" r="3.1" fill={`url(#${id}-gold)`} {...line} />
        <circle cx="46" cy="8.6" r="3.1" fill={`url(#${id}-gold)`} {...line} />
        <path
          d="M24 46c-3 .4-6-1.4-6.6-4.2M40 46c3.6-.6 6.2-3.4 6.4-7.2"
          stroke="#C0ADE4"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M23.5 45c0-5 17-5 17 0 .8 6.4.4 12-2.7 12.6-1.9.3-2.8-2-5.8-2s-3.9 2.3-5.8 2C23.1 57 22.7 51.4 23.5 45Z"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <path
          d="M14.5 29.5C14.5 19.5 22 14 32 14s17.5 5.5 17.5 15.5S42 43.5 32 43.5s-17.5-4-17.5-14Z"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <g fill="#FFFFFF" opacity="0.5">
          <circle cx="27" cy="19.6" r="1.5" />
          <circle cx="31.5" cy="18" r="1" />
        </g>
        <Face x={32} y={30} gap={7.4} scale={1.35} mood="curious" blink={1} />
        <Star x={32} y={50} r={2.8} />
      </>
    ),
  },

  alien_glow: {
    tones: ["cream", "rose", "gold"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={14} />
        <circle cx="47" cy="50" r="4.6" fill={`url(#${id}-cream)`} {...line} />
        <ellipse
          cx="32"
          cy="49.5"
          rx="14.5"
          ry="8.8"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <g transform="rotate(-9 25 24)">
          <ellipse
            cx="25"
            cy="14.5"
            rx="4.8"
            ry="12"
            fill={`url(#${id}-cream)`}
            {...line}
          />
          <ellipse
            cx="25"
            cy="15.5"
            rx="2.2"
            ry="8.4"
            fill={`url(#${id}-rose)`}
          />
        </g>
        <path
          d="M36 25C36 12 41 4.5 46 7c5.5 2.8 4.5 12.5 6.5 17 1 2.6-3 4-5 1.6-2.6-3-3.5-9-5.5-9-1.8 0-1.5 5-2 9.4Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <path
          d="M40.5 14c1-3.4 3-5 4.6-4 2.7 1.6 2.5 8 3.6 11.6-2-2.6-3.2-7-5.4-7.8Z"
          fill="#F0B2CB"
          opacity="0.8"
        />
        <path
          d="M17.5 34C17.5 26 24 22 32 22s14.5 4 14.5 12S40 45.5 32 45.5 17.5 42 17.5 34Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <Face x={32} y={34} gap={6.4} scale={1.15} mood="sleepy" />
        <path d="M30.8 36h2.4L32 37.4Z" fill="#DD8BAE" />
        <path
          d="M34.5 45.5a5.4 5.4 0 1 0 3.3 9 6.2 6.2 0 0 1-3.3-9Z"
          fill={`url(#${id}-gold)`}
          {...line}
        />
        <ellipse
          cx="25.5"
          cy="51.5"
          rx="3.4"
          ry="2.5"
          fill="#FFFFFF"
          {...line}
        />
        <ellipse
          cx="38.8"
          cy="51.5"
          rx="3.4"
          ry="2.5"
          fill="#FFFFFF"
          {...line}
        />
      </>
    ),
  },

  fireflies: {
    tones: ["rose", "lavender", "gold", "stem", "mint"],
    motion: "sway",
    draw: (id) => (
      <>
        <circle cx="32" cy="30" r="22" fill="#F6D365" opacity="0.14" />
        <Islet id={id} />
        <Mushroom id={id} x={19} y={52} scale={0.72} cap="lavender" tilt={-6} />
        <Mushroom id={id} x={46} y={52.5} scale={0.62} cap="gold" tilt={7} />
        <Mushroom
          id={id}
          x={32}
          y={54}
          scale={1.18}
          cap="rose"
          face
          blink={2.5}
        />
        <Star x={12} y={24} r={3} twinkle={0} />
        <Star x={52} y={22} r={3.6} twinkle={1.4} />
        <Star x={47} y={9} r={2.4} twinkle={2.3} />
      </>
    ),
  },

  whisper_wisp: {
    tones: ["lavender", "cream", "rose", "gold"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={14} />
        <path
          d="M39 56c13 2 20-6 18-17-.8-5-3-9-5.5-11.5-1.6 4.5-6 6-7 11-.8 4-2 8-8 9Z"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <path
          d="M51.5 27.5c2.5 2.5 4.7 6.5 5.5 11.5-2.5.6-4-1.5-5.6-1-1.7.6-3 1.5-5.6 0 1.2-4.5 4.4-6.3 5.7-10.5Z"
          fill={`url(#${id}-cream)`}
        />
        <Star x={51.5} y={25} r={4.6} twinkle={0.8} />
        <path
          d="M21 57c-1.5-11 3-18 10-18s11.5 7 10 18c-.2 1.6-19.8 1.6-20 0Z"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <path
          d="M31 43c4 0 5.5 5 4 9.5-1.2 3.2-6.8 3.2-8 0C25.5 48 27 43 31 43Z"
          fill={`url(#${id}-cream)`}
        />
        <path
          d="M11.5 10.5c4.5.8 8.5 3.6 11 7 5-1.6 12-1.6 17 0 2.5-3.4 6.5-6.2 11-7 1.2 7.5.5 14.5-2.5 19.5-3.6 7-9.5 12-17 12s-13.4-5-17-12c-3-5-3.7-12-2.5-19.5Z"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <path
          d="M15 15c3 1 5 2.7 6.3 4.6-2 1-3.7 2.7-4.7 4.8-1.3-3-1.8-6-1.6-9.4ZM47 15c-3 1-5 2.7-6.3 4.6 2 1 3.7 2.7 4.7 4.8 1.3-3 1.8-6 1.6-9.4Z"
          fill={`url(#${id}-rose)`}
        />
        <path
          d="M14.2 31c6-1.5 12 .5 16.8 6.5 4.8-6 10.8-8 16.8-6.5C44 37.5 38.5 42 31 42s-13-4.5-16.8-11Z"
          fill={`url(#${id}-cream)`}
        />
        <Face x={31} y={29} gap={7.6} scale={1.2} mouth={false} blink={3.2} />
        <path
          d="M29.2 35h3.6c.6 0 .8.7.4 1.1L31 38l-2.2-1.9c-.4-.4-.2-1.1.4-1.1Z"
          fill={INK}
        />
      </>
    ),
  },

  tide_creature: {
    tones: ["plum", "cream", "rose", "gold"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={13} />
        <ellipse
          cx="25.5"
          cy="56.5"
          rx="5"
          ry="2.6"
          fill={`url(#${id}-gold)`}
          {...line}
        />
        <ellipse
          cx="38.5"
          cy="56.5"
          rx="5"
          ry="2.6"
          fill={`url(#${id}-gold)`}
          {...line}
        />
        <path
          d="M17 38c-5 1-8 6-7.5 11 3.5.5 7-1 8.5-3.5ZM47 38c5 1 8 6 7.5 11-3.5.5-7-1-8.5-3.5Z"
          fill={`url(#${id}-plum)`}
          {...line}
        />
        <path
          d="M31 11c.3-3 2.5-4.5 4.5-4-1 1-1.2 2.2-1 3.8"
          fill="none"
          stroke="#7564AC"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M15 36C15 20 21 10 32 10s17 10 17 26-5 20.5-17 20.5S15 52 15 36Z"
          fill={`url(#${id}-plum)`}
          {...line}
        />
        <path
          d="M20.5 44c0-3 23-3 23 0 .5 7-3.5 11-11.5 11s-12-4-11.5-11Z"
          fill={`url(#${id}-cream)`}
        />
        <path
          d="M32 21c3-4.5 13-4.5 13.5 5C46 34 40 38 32 38s-14-4-13.5-12C19 16.5 29 16.5 32 21Z"
          fill={`url(#${id}-cream)`}
        />
        <Face x={32} y={27.5} gap={6.4} scale={1.2} mouth={false} blink={0.4} />
        <path
          d="M29 30.5c1.6-1.3 4.4-1.3 6 0-.6 2.2-2 3.4-3 3.4s-2.4-1.2-3-3.4Z"
          fill={`url(#${id}-gold)`}
          {...line}
        />
        <path
          d="M37 42.5c3.5 1 5.5 6 4.5 11.5-1.8.8-4.2.6-5.6-.4.6-4-.3-7.6-2.4-9.6Z"
          fill={`url(#${id}-rose)`}
          {...line}
        />
        <path
          d="M16 37.5c7 4.5 25 4.5 32 0 1.6 1.4 1.8 4 .4 5.6-7.4 4.6-25.4 4.6-32.8 0-1.4-1.6-1.2-4.2.4-5.6Z"
          fill={`url(#${id}-rose)`}
          {...line}
        />
      </>
    ),
  },

  cloud_sheep: {
    tones: ["cream", "peach", "lavender", "plum"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={15} />
        <g fill={`url(#${id}-plum)`}>
          <rect x="21" y="47" width="5" height="10" rx="2.5" />
          <rect x="38" y="47" width="5" height="10" rx="2.5" />
        </g>
        <path
          d="M17 51c-8 1-12-7-7-12-5-6 0-14 7-13 1-9 12-12 17-6 6-5 16 0 15 8 7 1 9 10 3 14 3 6-3 11-9 9-4 4-12 4-15 0-3 3-8 3-11 0Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <g fill="none" stroke="#CDBDE6" strokeWidth="1.3" strokeLinecap="round">
          <path d="M14 42c1.5 1.5 4 1.5 5.5 0M46 44c1.5 1.5 4 1 5-.5M43 26c1.5 0 3 1 3.3 2.6" />
        </g>
        <g fill={`url(#${id}-peach)`} {...line}>
          <ellipse
            cx="19.5"
            cy="34"
            rx="4.6"
            ry="2.7"
            transform="rotate(24 19.5 34)"
          />
          <ellipse
            cx="44.5"
            cy="34"
            rx="4.6"
            ry="2.7"
            transform="rotate(-24 44.5 34)"
          />
          <path d="M22 35c0-7 4-10 10-10s10 3 10 10-4 11-10 11-10-4-10-11Z" />
        </g>
        <path
          d="M23 28c-1-4 3-7 6-5 1-3 6-3 7 0 4-1.5 7 2 5 5-1 3-5 3-6 1-1.5 2-5 2-6.5 0-1.5 2-5 1.5-5.5-1Z"
          fill="#FFFFFF"
          {...line}
        />
        <Face x={32} y={36} gap={4.8} blink={1.9} />
        <Star x={51} y={17} r={3.4} twinkle={1} />
      </>
    ),
  },

  pulse_orb: {
    tones: ["plum", "rose", "gold", "lavender"],
    motion: "bob",
    draw: (id) => (
      <>
        <Shadow rx={11} />
        <g transform="rotate(-14 32 32)">
          <path
            d="M4.5 33A27.5 8.5 0 0 1 59.5 33"
            fill="none"
            stroke="#DD8BAE"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        </g>
        <path
          d="M46 40c4.5 0 7.5-3 8-7.5"
          stroke="#7564AC"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M19 42c-3 1.5-5.5 1.5-8 0"
          stroke="#7564AC"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="26.5" cy="55" rx="4.2" ry="2.6" fill="#6B5A9F" />
        <ellipse cx="37.5" cy="55" rx="4.2" ry="2.6" fill="#6B5A9F" />
        <circle cx="32" cy="35" r="19" fill={`url(#${id}-plum)`} {...line} />
        <g fill="#C9B8EA" opacity="0.45">
          <ellipse
            cx="23"
            cy="23.5"
            rx="4"
            ry="2.6"
            transform="rotate(-24 23 23.5)"
          />
          <circle cx="42.5" cy="47" r="2.4" />
          <circle cx="40" cy="22.5" r="1.5" />
        </g>
        <g transform="rotate(-14 32 32)">
          <path
            d="M59.5 33A27.5 8.5 0 0 1 4.5 33"
            fill="none"
            stroke="#F0B2CB"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M55 36.3A27.5 8.5 0 0 1 34 41.5"
            fill="none"
            stroke="#FDE0EA"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>
        <g transform="translate(0 -3)">
          <ellipse cx="24.5" cy="31" rx="3" ry="3.7" fill="#FFFFFF" />
          <ellipse cx="39.5" cy="31" rx="3" ry="3.7" fill="#FFFFFF" />
        </g>
        <Face
          x={32}
          y={28.2}
          gap={7.5}
          scale={1.15}
          mouth={false}
          blink={2.8}
        />
        <Star x={49} y={10} r={5} twinkle={0.5} />
      </>
    ),
  },

  /* ——— Ground ——— */

  lantern_ground: {
    tones: ["gold", "plum", "mint", "lavender", "rose"],
    motion: "still",
    draw: (id) => (
      <>
        <Islet id={id} />
        <circle cx="38" cy="29" r="19" fill="#F6D365" opacity="0.2" />
        <path
          d="M20 53V18c0-11 18-12 18-1"
          stroke="#7564AC"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M20 40c-5 0-7-3-6.5-6 3.5 0 6 2 6.5 6Z"
          fill={`url(#${id}-mint)`}
          {...line}
        />
        <g className="sprite-swing">
          <path
            d="M38 16v4"
            stroke="#7564AC"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M31 25c0-3.5 3-5.5 7-5.5s7 2 7 5.5Z"
            fill={`url(#${id}-plum)`}
            {...line}
          />
          <path
            d="M31.5 25h13c1.4 5 1.4 9 0 14h-13c-1.4-5-1.4-9 0-14Z"
            fill={`url(#${id}-gold)`}
            {...line}
          />
          <path
            d="M38 27.5c3 3.6 3.4 5.6 3.4 7a3.4 3.4 0 0 1-6.8 0c0-1.4.4-3.4 3.4-7Z"
            fill="#FFFDF2"
            className="sprite-glow"
          />
          <rect
            x="30.5"
            y="38.5"
            width="15"
            height="3.2"
            rx="1.6"
            fill={`url(#${id}-plum)`}
            {...line}
          />
        </g>
        <StarBloom x={30} y={50.5} r={4} fill={`url(#${id}-rose)`} />
        <StarBloom x={46.5} y={51.5} r={3.2} fill={`url(#${id}-lavender)`} />
      </>
    ),
  },

  crystal_cluster: {
    tones: ["rose", "lavender", "gold", "mint"],
    motion: "sway",
    draw: (id) => (
      <>
        <Islet id={id} />
        <g fill="none" stroke="#84B48C" strokeWidth="2.2" strokeLinecap="round">
          <path d="M32 53C31 42 33 32 33 23" />
          <path d="M29 53c-2-6-8-10-11-15" />
          <path d="M36 53c1-6 7-9 11-13" />
        </g>
        <path
          d="M32.5 45c-5 0-8-2.5-8.5-6 5-.5 8 2 8.5 6ZM33 41c4 0 7-2 7.5-5-4-.5-7 1.5-7.5 5Z"
          fill={`url(#${id}-mint)`}
          {...line}
        />
        <StarBloom x={16.5} y={35} r={9} fill={`url(#${id}-lavender)`} />
        <StarBloom x={48} y={37.5} r={8} fill={`url(#${id}-gold)`} />
        <StarBloom x={33} y={18} r={12.5} fill={`url(#${id}-rose)`} />
      </>
    ),
  },

  tide_pool: {
    tones: ["gold", "rose", "mint", "lavender"],
    motion: "sway",
    draw: (id) => (
      <>
        <Islet id={id} />
        <g fill="none" stroke="#84B48C" strokeWidth="1.9" strokeLinecap="round">
          <path d="M23 53c-2-8-8-12-10-21" />
          <path d="M29 53c-1-12-3-22-1-36" />
          <path d="M35 53c0-9 3-14 5-24" />
          <path d="M41 53c1-5 6-9 10-14" />
        </g>
        <path
          d="M13 30L28 15 40 27 51 37"
          fill="none"
          stroke="#A992D6"
          strokeWidth="1.3"
          strokeDasharray="1.5 2.6"
          strokeLinecap="round"
        />
        <path
          d="M24 46c-3.5.5-6-1-7-3.5 3.5-.8 6 .7 7 3.5ZM36.5 43c3.5 0 5.5-2 6-4.5-3.5 0-5.7 1.7-6 4.5Z"
          fill={`url(#${id}-mint)`}
          {...line}
        />
        <PlumpStar x={13} y={29} r={6.6} fill={`url(#${id}-rose)`} />
        <PlumpStar x={40} y={26} r={6.4} fill={`url(#${id}-lavender)`} />
        <PlumpStar x={51.5} y={37} r={5.4} fill={`url(#${id}-gold)`} />
        <PlumpStar x={28} y={14} r={9} fill={`url(#${id}-gold)`} />
        <Face x={28} y={14} gap={2.7} scale={0.66} blink={1.5} />
      </>
    ),
  },

  moss_bloom: {
    tones: ["rose", "lavender", "stem", "mint"],
    motion: "sway",
    draw: (id) => (
      <>
        <circle cx="32" cy="32" r="21" fill="#E8A0BF" opacity="0.13" />
        <Islet id={id} />
        <Mushroom
          id={id}
          x={41}
          y={53.5}
          scale={0.98}
          cap="lavender"
          face
          tilt={6}
          blink={2.2}
        />
        <Mushroom
          id={id}
          x={23}
          y={54}
          scale={1.3}
          cap="rose"
          face
          tilt={-4}
          blink={0.6}
        />
        <Star x={50} y={16} r={3} twinkle={1.2} />
      </>
    ),
  },

  garden_stone: {
    tones: ["rose", "cream", "gold", "mint", "lavender", "plum"],
    motion: "still",
    draw: (id) => (
      <>
        <Islet id={id} />
        <rect
          x="41"
          y="20"
          width="5"
          height="10"
          rx="1.5"
          fill={`url(#${id}-plum)`}
          {...line}
        />
        <path
          d="M18 35h28v16.5c0 2.4-28 2.4-28 0Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <path
          d="M12.5 36.5C20 34 27 26 31 17.5c.4-1 1.6-1 2 0C37 26 44 34 51.5 36.5c1.5.6 1.2 2.6-.4 2.8-12.6 1.7-25.6 1.7-38.2 0-1.6-.2-1.9-2.2-.4-2.8Z"
          fill={`url(#${id}-rose)`}
          {...line}
        />
        <path
          d="M22 35.5c2.5 1.5 5 1.5 7.5 0 2.5 1.5 5 1.5 7.5 0 2.2 1.4 4 1.5 6 .4M27.5 28.5c2 1.3 4 1.3 6 0 1.5 1 3 1.2 4.5.4"
          fill="none"
          stroke="#DD8BAE"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <path
          d="M33.5 4.5a7 7 0 1 0 5.8 10.6 8.2 8.2 0 0 1-5.8-10.6Z"
          fill={`url(#${id}-gold)`}
          {...line}
        />
        <path
          d="M27.5 53v-6.5c0-5.5 8.5-5.5 8.5 0V53Z"
          fill={`url(#${id}-plum)`}
          {...line}
        />
        <circle cx="34" cy="48.5" r="0.8" fill="#F9DB7C" />
        <circle
          cx="41"
          cy="45"
          r="3.2"
          fill={`url(#${id}-gold)`}
          {...line}
          className="sprite-glow"
        />
        <path
          d="M41 41.8v6.4M37.8 45h6.4"
          stroke="#6A5896"
          strokeOpacity="0.45"
          strokeWidth="0.9"
        />
        <circle
          cx="22.5"
          cy="45"
          r="2.6"
          fill={`url(#${id}-gold)`}
          {...line}
          className="sprite-glow"
        />
      </>
    ),
  },

  star_lily: {
    tones: ["rose", "cream", "gold", "mint", "lavender"],
    motion: "sway",
    draw: (id) => (
      <>
        <Islet id={id} />
        <path
          d="M32 53c0-8-1-14 0-24"
          stroke="#84B48C"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M32 51c-8 0-13-4-14-11 8 0 13 4 14 11ZM32 47c6 0 11-3 12-9-7-.5-11 3-12 9Z"
          fill={`url(#${id}-mint)`}
          {...line}
        />
        <g transform="translate(32 21)">
          {[30, 90, 150, 210, 270, 330].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <path
                d="M0 0C-6-5-5-13 0-18 5-13 6-5 0 0Z"
                fill={`url(#${id}-rose)`}
                {...line}
              />
              <path
                d="M0-18c-1.7 1.7-2.8 3.7-3.3 5.7 2.2 1.2 4.4 1.2 6.6 0C2.8-14.3 1.7-16.3 0-18Z"
                fill="#F9DB7C"
              />
            </g>
          ))}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d="M0 0C-3.5-3-3-8 0-11 3-8 3.5-3 0 0Z"
              fill={`url(#${id}-cream)`}
              {...line}
            />
          ))}
          <circle r="3.4" fill={`url(#${id}-gold)`} {...line} />
        </g>
      </>
    ),
  },

  glow_fern: {
    tones: ["mint", "gold", "lavender"],
    motion: "sway",
    draw: (id) => (
      <>
        <circle cx="32" cy="30" r="20" fill="#F6D365" opacity="0.13" />
        <Islet id={id} />
        <g fill="none" stroke="#8FBE96" strokeWidth="3" strokeLinecap="round">
          <path d="M32 53C31 38 28 26 33 15c2.5-5.5 9.5-4 8.5 1-.8 4-5.5 3-4.5 0" />
          <path d="M29 53C26 44 18 40 13 33c-3-4.5 1-9 4.5-6.5 2.6 2 .6 5-1.6 3.7" />
          <path d="M35 53c2-8 9-12 14-17 3.6-3.7 1.5-8.6-2-7.4-3 1-2 4.3.4 3.9" />
        </g>
        <g fill="#C6E5C6" {...line}>
          <path d="M30.5 40c-5 .5-8-2-8.5-5.5 4.5-.4 7.7 1.7 8.5 5.5ZM30.5 40c4.5-.5 7-3 7-6.5-4 0-6.7 2.7-7 6.5ZM29.8 28c-4 .2-6.3-1.8-6.8-4.8 3.7-.3 6.2 1.5 6.8 4.8ZM30.3 27c3.7-.6 5.5-2.8 5.3-5.7-3.3.3-5.2 2.5-5.3 5.7ZM22 42.5c-3.6 1.6-6.6.6-8.2-2 3-1.7 6.2-.9 8.2 2ZM42.5 41.5c3.4 1.7 6.5 1 8.3-1.4-2.9-1.9-6.1-1.3-8.3 1.4Z" />
        </g>
        <Star x={39.5} y={13.5} r={4.2} twinkle={0} />
        <Star x={15.5} y={28.5} r={3.2} twinkle={1.3} />
        <Star x={48} y={30} r={3.2} twinkle={2.4} />
        <Star x={23} y={13} r={2.2} twinkle={3} />
      </>
    ),
  },

  /* ——— Moons ——— */

  silver_moon: {
    tones: ["cream", "gold", "rose"],
    motion: "drift",
    draw: (id) => (
      <>
        <path
          d="M36 5C18 5 7 17 7 32s11 27 27 27c9 0 16-4 20-10-16 3-29-5-29-20C25 18 29 9 36 5Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <g fill="#CDBDE6" opacity="0.5">
          <circle cx="24" cy="51" r="2.3" />
          <circle cx="33" cy="55" r="1.4" />
          <circle cx="15" cy="24" r="1.8" />
        </g>
        <Face x={16} y={36} gap={4} scale={0.95} mood="sleepy" />
        <g className="sprite-swing sprite-swing--top">
          <path
            d="M35.5 6 37 34M35.5 6 53 34"
            stroke="#A992D6"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <rect
            x="34"
            y="33.5"
            width="21"
            height="3.2"
            rx="1.6"
            fill={`url(#${id}-rose)`}
            {...line}
          />
          <PlumpStar x={45} y={26.5} r={7.2} fill={`url(#${id}-gold)`} />
          <Face x={45} y={26.5} gap={2.3} scale={0.58} blink={1.1} />
        </g>
      </>
    ),
  },

  ember_moon: {
    tones: ["peach", "gold", "rose"],
    motion: "drift",
    draw: (id) => (
      <>
        <circle
          cx="32"
          cy="32"
          r="29"
          fill="#F6D365"
          opacity="0.18"
          className="sprite-glow"
        />
        <circle cx="32" cy="32" r="24" fill="#F6C3A6" opacity="0.32" />
        <circle cx="32" cy="32" r="19.5" fill={`url(#${id}-peach)`} {...line} />
        <path
          d="M14 38c6 6 17 9 26 7 5-1 9-4 11-8-2.4 9-10 14.5-19 14.5S16 46.5 14 38Z"
          fill="#E39C7B"
          opacity="0.4"
        />
        <g fill="#FFF6D2" opacity="0.6">
          <circle cx="23" cy="22.5" r="3" />
          <circle cx="42" cy="21" r="1.9" />
          <circle cx="44" cy="41" r="2.3" />
        </g>
        <Face x={32} y={32} gap={6.6} scale={1.2} mood="sleepy" />
        <Star x={55} y={12} r={3} twinkle={0.7} />
      </>
    ),
  },

  pearl_moon: {
    tones: ["cream", "sky", "rose", "gold"],
    motion: "drift",
    draw: (id) => (
      <>
        <circle
          cx="32"
          cy="32"
          r="26"
          fill="#FFFFFF"
          opacity="0.32"
          className="sprite-glow"
        />
        <circle cx="32" cy="32" r="20" fill={`url(#${id}-cream)`} {...line} />
        <path
          d="M13 36c4 10 13 15 22 14 8-1 14-6 16.5-13-6 6-13 9-20.5 9S17 42 13 36Z"
          fill="#F0B2CB"
          opacity="0.42"
        />
        <path
          d="M17 41c4 6 10 9.5 17 9 6-.4 11-3.5 14-8-5 3.6-10 5.4-16 5.4S21 45 17 41Z"
          fill="#B4D6E6"
          opacity="0.6"
        />
        <ellipse
          cx="24.5"
          cy="22.5"
          rx="6"
          ry="3.8"
          fill="#FFFFFF"
          transform="rotate(-34 24.5 22.5)"
        />
        <circle cx="19.5" cy="30" r="1.5" fill="#FFFFFF" />
        <g fill="none" stroke="#D3C5E8" strokeWidth="1.2">
          <circle cx="41" cy="27" r="2.7" />
          <circle cx="35.5" cy="36.5" r="1.7" />
        </g>
        <Star x={49} y={13} r={4.6} twinkle={0.4} />
        <Star x={55} y={22} r={2.2} twinkle={1.9} />
      </>
    ),
  },

  mirror_moon: {
    tones: ["gold", "sky", "cream", "rose"],
    motion: "drift",
    draw: (id) => (
      <>
        <g fill={`url(#${id}-gold)`} {...line}>
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={(32 + Math.cos((i * Math.PI) / 6) * 20.5).toFixed(2)}
              cy={(34 + Math.sin((i * Math.PI) / 6) * 20.5).toFixed(2)}
              r="4.2"
            />
          ))}
          <circle cx="32" cy="34" r="20.5" />
        </g>
        <circle cx="32" cy="34" r="16.5" fill={`url(#${id}-sky)`} {...line} />
        <path
          d="M20.5 41 38.5 19.8c2.3.8 4.3 2.1 6 3.8L25.3 48.9c-2-1.6-3.7-4.5-4.8-7.9Z"
          fill="#FFFFFF"
          opacity="0.62"
        />
        <path
          d="M30 50.2 47.6 29c.5 1.3.8 2.7.9 4.2L34.8 50.3c-1.6.3-3.2.2-4.8-.1Z"
          fill="#FFFFFF"
          opacity="0.42"
        />
        <path
          d="M33.5 1.5a7 7 0 1 0 5.8 10.6 8.2 8.2 0 0 1-5.8-10.6Z"
          fill={`url(#${id}-rose)`}
          {...line}
        />
        <Star x={41} y={43} r={3.8} fill="#FFFFFF" twinkle={0.9} />
      </>
    ),
  },

  quiet_satellite: {
    tones: ["plum", "lavender"],
    motion: "drift",
    draw: (id) => (
      <>
        <g transform="rotate(-16 32 32)" fill="none" strokeLinecap="round">
          <path d="M4 32A28 9 0 0 1 60 32" stroke="#DD8BAE" strokeWidth="3.4" />
          <path
            d="M8 31A24 6.5 0 0 1 56 31"
            stroke="#F9DB7C"
            strokeWidth="1.3"
          />
        </g>
        <circle cx="32" cy="32" r="16.5" fill={`url(#${id}-plum)`} {...line} />
        <path
          d="M17 28c7 3 22 2 30-3M16.5 36c8 3.6 23 2.6 31-2.5"
          stroke="#C9B8EA"
          strokeOpacity="0.45"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <g transform="rotate(-16 32 32)" fill="none" strokeLinecap="round">
          <path d="M60 32A28 9 0 0 1 4 32" stroke="#F0B2CB" strokeWidth="3.4" />
          <path d="M56 33A24 7 0 0 1 8 33" stroke="#F9DB7C" strokeWidth="1.3" />
        </g>
        <Star x={52} y={12} r={4} twinkle={0.6} />
        <Star x={11} y={50} r={2.6} twinkle={2} />
      </>
    ),
  },

  /* ——— Rings ——— */

  soft_ring: {
    tones: ["lavender"],
    motion: "still",
    draw: (id, part) => (
      <Ring id={id} part={part}>
        {(d) => (
          <g fill="none" strokeLinecap="round">
            <path
              d={d}
              stroke="#A992D6"
              strokeOpacity="0.5"
              strokeWidth="5.4"
            />
            <path d={d} stroke="#EFE7FB" strokeWidth="4" />
            <path d={d} stroke="#CDBDE6" strokeWidth="1" />
          </g>
        )}
      </Ring>
    ),
  },

  ember_ring: {
    tones: ["lavender"],
    motion: "still",
    draw: (id, part) => (
      <>
        <Ring id={id} part={part}>
          {(d) => (
            <g fill="none" strokeLinecap="round">
              <path
                d={d}
                stroke="#F6D365"
                strokeOpacity="0.28"
                strokeWidth="8.5"
              />
              <path d={d} stroke="#E9A074" strokeWidth="4.2" />
              <path d={d} stroke="#FBDD86" strokeWidth="2" />
            </g>
          )}
        </Ring>
        {part !== "back" ? (
          <>
            <Star x={16} y={45} r={2.7} fill="#FFF1C2" twinkle={0.3} />
            <Star x={50} y={35} r={2.2} fill="#FFF1C2" twinkle={1.7} />
          </>
        ) : null}
      </>
    ),
  },

  aurora_ring: {
    tones: ["lavender"],
    motion: "still",
    draw: (id, part) => (
      <>
        <defs>
          <linearGradient
            id={`${id}-aurora`}
            gradientUnits="userSpaceOnUse"
            x1="4"
            y1="0"
            x2="60"
            y2="0"
          >
            <stop offset="0" stopColor="#E8A0BF" />
            <stop offset="0.35" stopColor="#B6A2E2" />
            <stop offset="0.66" stopColor="#8CC4D4" />
            <stop offset="1" stopColor="#F6D365" />
          </linearGradient>
        </defs>
        <Ring id={id} part={part}>
          {(d) => (
            <g fill="none" stroke={`url(#${id}-aurora)`} strokeLinecap="round">
              <path d={d} strokeOpacity="0.3" strokeWidth="9" />
              <path d={d} strokeWidth="4" />
              <path
                d={d}
                stroke="#FFFFFF"
                strokeOpacity="0.6"
                strokeWidth="0.9"
              />
            </g>
          )}
        </Ring>
      </>
    ),
  },

  halo_ring: {
    tones: ["lavender", "gold"],
    motion: "still",
    draw: (id, part) => (
      <>
        {part === "whole" ? (
          <circle
            cx="32"
            cy="32"
            r="13.5"
            fill={`url(#${id}-lavender)`}
            {...line}
          />
        ) : null}
        {part !== "front" ? (
          <g fill="none">
            <circle
              cx="32"
              cy="32"
              r="24"
              stroke="#F6D365"
              strokeOpacity="0.26"
              strokeWidth="6"
            />
            <circle cx="32" cy="32" r="24" stroke="#EFC252" strokeWidth="1.9" />
            <circle
              cx="32"
              cy="32"
              r="26.6"
              stroke="#F9DB7C"
              strokeOpacity="0.6"
              strokeWidth="0.7"
            />
          </g>
        ) : null}
        {part !== "back" ? (
          <>
            <Star x={49} y={15} r={5} twinkle={0.4} />
            <Star x={15} y={49} r={3.6} twinkle={1.9} />
            <Star x={12.5} y={18} r={2.5} twinkle={2.9} />
          </>
        ) : null}
      </>
    ),
  },

  /* ——— Sky ——— */

  mist_sky: {
    tones: ["cream", "lavender"],
    motion: "drift",
    draw: (id) => (
      <>
        <Cloud x={42} y={22} scale={0.9} fill={`url(#${id}-lavender)`} />
        <Face x={42} y={21} gap={4} scale={0.85} mood="sleepy" />
        <Cloud x={25} y={42} scale={1.25} fill={`url(#${id}-cream)`} />
        <Face x={24.5} y={41} gap={5.4} scale={1.08} blink={1.7} />
        <Star x={55} y={45} r={3.2} twinkle={0.8} />
        <Star x={13} y={18} r={2.6} twinkle={2.1} />
      </>
    ),
  },

  aurora_veil: {
    tones: [],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          {(
            [
              ["a", "#8CC4D4"],
              ["b", "#B6A2E2"],
              ["c", "#E8A0BF"],
            ] as const
          ).map(([k, color]) => (
            <linearGradient
              key={k}
              id={`${id}-veil-${k}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0" stopColor={color} stopOpacity="0" />
              <stop offset="0.55" stopColor={color} stopOpacity="0.75" />
              <stop offset="1" stopColor={color} stopOpacity="0.95" />
            </linearGradient>
          ))}
          <linearGradient id={`${id}-veil-edge`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0.06" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="0.28" stopColor="#FFFFFF" />
            <stop offset="0.72" stopColor="#FFFFFF" />
            <stop offset="0.94" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <mask
            id={`${id}-veil-mask`}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="64"
            height="64"
          >
            <rect width="64" height="64" fill={`url(#${id}-veil-edge)`} />
          </mask>
        </defs>
        <g mask={`url(#${id}-veil-mask)`}>
          <path
            d="M4 14C14 4 22 18 32 10S52 2 60 10v26c-8-8-18 0-28 8S14 38 4 48Z"
            fill={`url(#${id}-veil-b)`}
          />
          <path
            d="M4 26c9-9 18 5 28-2s19-8 28-1v23c-9-7-18 0-28 7S13 46 4 56Z"
            fill={`url(#${id}-veil-a)`}
          />
          <path
            d="M8 36c8-6 15 5 24-1s16-6 24 0v14c-8-5-15 1-24 6S16 50 8 56Z"
            fill={`url(#${id}-veil-c)`}
          />
        </g>
        <Star x={18} y={12} r={3.4} fill="#FFF1C2" twinkle={0.5} />
        <Star x={47} y={18} r={4.2} fill="#FFF1C2" twinkle={1.6} />
        <Star x={31} y={28} r={2.4} fill="#FFFFFF" twinkle={2.6} />
      </>
    ),
  },

  sparkle_sky: {
    tones: ["gold"],
    motion: "drift",
    draw: (id) => (
      <>
        <circle cx="28" cy="33" r="17" fill="#F6D365" opacity="0.18" />
        <PlumpStar x={28} y={33} r={15} fill={`url(#${id}-gold)`} />
        <Face x={28} y={33.5} gap={4.6} blink={0.9} />
        <Star x={49} y={14} r={7} fill="#F0B2CB" twinkle={0.3} />
        <Star x={52} y={44} r={5} fill="#B9A6E2" twinkle={1.5} />
        <Star x={11} y={13} r={4.4} fill="#B9A6E2" twinkle={2.5} />
        <Star x={13} y={54} r={3.2} fill="#F0B2CB" twinkle={3.2} />
        <Star x={39} y={57} r={2.6} twinkle={0.9} />
      </>
    ),
  },

  dust_trail: {
    tones: ["gold"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-dust`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#B9A6E2" stopOpacity="0" />
            <stop offset="0.5" stopColor="#F0B2CB" stopOpacity="0.8" />
            <stop offset="1" stopColor="#F9DB7C" />
          </linearGradient>
        </defs>
        <path
          d="M4 54C18 55 18 38 29 36s14-6 22-20c-2 16-8 24-18 27S20 58 4 54Z"
          fill={`url(#${id}-dust)`}
        />
        <g fill="#FFFDF6">
          <circle cx="24" cy="44" r="1.2" />
          <circle cx="33" cy="38.5" r="1.4" />
          <circle cx="42" cy="31" r="1.2" />
        </g>
        <Star x={14} y={41} r={3} fill="#B9A6E2" twinkle={2.2} />
        <Star x={29} y={25} r={3.8} fill="#F0B2CB" twinkle={1.3} />
        <Star x={45} y={46} r={3.2} fill="#B9A6E2" twinkle={0.5} />
        <Star x={27} y={57} r={2.4} fill="#F0B2CB" twinkle={3} />
        <PlumpStar x={51} y={14} r={10} fill={`url(#${id}-gold)`} />
        <Face x={51} y={14.3} gap={3} scale={0.7} blink={2.7} />
      </>
    ),
  },

  /* ——— Outer space ——— */

  distant_comet: {
    tones: ["gold"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-tail`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#B9A6E2" stopOpacity="0" />
            <stop offset="0.55" stopColor="#E8A0BF" stopOpacity="0.75" />
            <stop offset="1" stopColor="#F9DB7C" />
          </linearGradient>
        </defs>
        <path
          d="M3 61C14 50 22 36 36 14l15 14C32 39 20 50 3 61Z"
          fill={`url(#${id}-tail)`}
        />
        <path
          d="M14 61c10-8 20-16 33-26l5-5c-9 15-24 25-38 31ZM3 47C12 40 22 28 33 13l3-1C29 28 17 40 3 47Z"
          fill={`url(#${id}-tail)`}
          opacity="0.6"
        />
        <circle cx="44" cy="20" r="16" fill="#F6D365" opacity="0.24" />
        <PlumpStar x={44} y={20} r={14} fill={`url(#${id}-gold)`} />
        <Face x={44} y={20.4} gap={4.3} scale={0.94} blink={1.3} />
        <Star x={24} y={20} r={3} fill="#F0B2CB" twinkle={0.6} />
        <Star x={40} y={46} r={2.7} fill="#B9A6E2" twinkle={2} />
      </>
    ),
  },

  ribbon_comet: {
    tones: ["rose", "gold", "cream"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-ribbon`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#F9DB7C" stopOpacity="0.1" />
            <stop offset="0.45" stopColor="#F9DB7C" />
            <stop offset="1" stopColor="#E594B6" />
          </linearGradient>
        </defs>
        <g fill="none" stroke={`url(#${id}-ribbon)`} strokeLinecap="round">
          <path
            d="M4 52c9 7 14-3 11-8s-11-1-6 5c7 8 20-1 29-21"
            strokeWidth="4.6"
          />
          <path
            d="M18 60c12 1 20-8 27-26"
            strokeWidth="3"
            strokeOpacity="0.75"
          />
        </g>
        <circle cx="45" cy="20" r="16" fill="#E8A0BF" opacity="0.22" />
        <circle cx="45" cy="20" r="12" fill={`url(#${id}-cream)`} {...line} />
        <Face x={45} y={20.5} gap={4.2} scale={0.95} blink={2.4} />
        <path
          d="M38 33c-5-4-9-2-8 2s6 3 8-2Zm0 0c-1 6 2 9 5 7s1-7-5-7Z"
          fill={`url(#${id}-rose)`}
          {...line}
        />
        <circle cx="38" cy="33" r="1.9" fill={`url(#${id}-gold)`} {...line} />
        <Star x={23} y={16} r={3.2} twinkle={1} />
      </>
    ),
  },

  nebula_haze: {
    tones: ["cream", "lavender", "rose", "gold"],
    motion: "drift",
    draw: (id) => (
      <>
        <ellipse
          cx="32"
          cy="37"
          rx="31"
          ry="21"
          fill="#C9B8EA"
          opacity="0.22"
        />
        <Cloud x={46} y={35} scale={0.9} fill={`url(#${id}-lavender)`} />
        <Cloud x={18} y={36} scale={0.95} fill={`url(#${id}-rose)`} />
        <PlumpStar x={24} y={30} r={9.5} fill={`url(#${id}-gold)`} />
        <Face x={24} y={29.5} gap={3} scale={0.72} mood="sleepy" />
        <circle
          cx="41"
          cy="31"
          r="7.6"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <Face x={41} y={30.5} gap={3} scale={0.72} blink={1.8} />
        <Cloud x={32} y={46} scale={1.5} fill={`url(#${id}-cream)`} />
        <Star x={10} y={18} r={3} twinkle={0.5} />
        <Star x={54} y={16} r={3.6} twinkle={1.9} />
      </>
    ),
  },

  friend_beacon: {
    tones: ["cream", "rose", "gold", "mint", "lavender", "plum"],
    motion: "drift",
    draw: (id) => (
      <>
        <defs>
          <linearGradient id={`${id}-beam`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F9DB7C" stopOpacity="0.75" />
            <stop offset="1" stopColor="#F9DB7C" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M34 16 62 5v24L34 20Z"
          fill={`url(#${id}-beam)`}
          className="sprite-glow"
        />
        <Islet id={id} />
        <path
          d="M26 24h12l3 28.5c0 2-18 2-18 0Z"
          fill={`url(#${id}-cream)`}
          {...line}
        />
        <path
          d="M25.3 31h13.5l.7 6.5H24.5ZM23.9 44.5h16.3l.6 6.5H23.2Z"
          fill={`url(#${id}-rose)`}
        />
        <rect
          x="23.5"
          y="21.5"
          width="17"
          height="3.6"
          rx="1.8"
          fill={`url(#${id}-plum)`}
          {...line}
        />
        <path d="M27 13h10v8.5H27Z" fill={`url(#${id}-gold)`} {...line} />
        <path
          d="M25 13.5c0-5 3-8 7-8s7 3 7 8Z"
          fill={`url(#${id}-rose)`}
          {...line}
        />
        <Star x={32} y={3.8} r={3.6} twinkle={0} />
        <path
          d="M29.5 53v-3.5c0-3.4 5-3.4 5 0V53Z"
          fill={`url(#${id}-plum)`}
          {...line}
        />
      </>
    ),
  },

  orbit_spark: {
    tones: ["gold", "rose", "lavender"],
    motion: "drift",
    draw: (id) => (
      <>
        <g fill="none" stroke="#B9A6E2" strokeWidth="1.3" strokeLinecap="round">
          <ellipse
            cx="32"
            cy="32"
            rx="28"
            ry="10"
            transform="rotate(-28 32 32)"
            strokeDasharray="1.5 3.2"
          />
          <ellipse
            cx="32"
            cy="32"
            rx="28"
            ry="10"
            transform="rotate(32 32 32)"
            strokeOpacity="0.6"
          />
        </g>
        <circle
          cx="32"
          cy="32"
          r="16"
          fill="#F6D365"
          opacity="0.26"
          className="sprite-glow"
        />
        <PlumpStar x={32} y={32} r={14} fill={`url(#${id}-gold)`} />
        <Face x={32} y={32.5} gap={4.3} scale={0.94} blink={0.2} />
        <circle cx="56" cy="18" r="3.8" fill={`url(#${id}-rose)`} {...line} />
        <circle
          cx="8.5"
          cy="17.5"
          r="2.9"
          fill={`url(#${id}-lavender)`}
          {...line}
        />
        <Star x={52} y={52} r={3.2} fill="#F0B2CB" twinkle={1.2} />
      </>
    ),
  },
};

/**
 * Universe collectibles, drawn as one illustrated family in Halo's palette.
 */
export function CosmeticSprite({
  visual,
  size = 28,
  className,
  part = "whole",
}: CosmeticSpriteProps) {
  const id = `cx${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const drawing = DRAWINGS[visual];
  if (!drawing) return null;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={["cosmetic-sprite", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    >
      <Tones id={id} use={drawing.tones} />
      <g className={`sprite-${drawing.motion}`}>{drawing.draw(id, part)}</g>
    </svg>
  );
}
