import type { CSSProperties, ReactNode } from "react";

/**
 * Shared drawing kit for Universe decorations, so every sprite has the same
 * light source, outline, palette, and face.
 */

const TONES = {
  lavender: ["#F0E8FC", "#C9B8EA", "#A992D6"],
  cream: ["#FFFFFF", "#F8F1FC", "#DDD0EE"],
  rose: ["#FDE0EA", "#F0B2CB", "#DD8BAE"],
  gold: ["#FFF6D2", "#F9DB7C", "#E9B645"],
  plum: ["#A896D8", "#7564AC", "#55457F"],
  sky: ["#E9F5FA", "#B4D6E6", "#84B2CE"],
  mint: ["#E2F3E0", "#B2D8B4", "#84B48C"],
  peach: ["#FFEBDD", "#F6C3A6", "#E39C7B"],
  stem: ["#FFFBF1", "#F6E6CA", "#DEC59D"],
} as const;

export type Tone = keyof typeof TONES;

export const INK = "#4A3B73";

/** The one outline used on every shape. */
export const line = {
  stroke: "#6A5896",
  strokeWidth: 1.1,
  strokeOpacity: 0.5,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
};

export function Tones({ id, use }: { id: string; use: readonly Tone[] }) {
  return (
    <defs>
      {use.map((tone) => {
        const [light, mid, deep] = TONES[tone];
        return (
          <radialGradient
            key={tone}
            id={`${id}-${tone}`}
            cx="0.36"
            cy="0.26"
            r="0.86"
          >
            <stop offset="0" stopColor={light} />
            <stop offset="0.52" stopColor={mid} />
            <stop offset="1" stopColor={deep} />
          </radialGradient>
        );
      })}
    </defs>
  );
}

const STAR =
  "M0 -10Q1.9 -1.9 10 0Q1.9 1.9 0 10Q-1.9 1.9 -10 0Q-1.9 -1.9 0 -10Z";

/** Halo's four-pointed star. */
export function Star({
  x,
  y,
  r,
  fill = "#F6D365",
  twinkle,
}: {
  x: number;
  y: number;
  r: number;
  fill?: string;
  /** Seconds of delay. Omit for a steady star. */
  twinkle?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 10})`}>
      <path
        d={STAR}
        fill={fill}
        className={twinkle === undefined ? undefined : "sprite-twinkle"}
        style={
          twinkle === undefined ? undefined : { animationDelay: `${-twinkle}s` }
        }
      />
    </g>
  );
}

/** A plump five-pointed star with room for a face. */
export function PlumpStar({
  x,
  y,
  r,
  fill,
}: {
  x: number;
  y: number;
  r: number;
  fill: string;
}) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${r / 10})`}
      d="M0-9.4C1.5-9.4 2.5-4.8 3.9-3.9 5.2-3 9.4-3.8 9.8-2.4 10.2-1 6.2 1.5 5.8 3 5.4 4.5 7.6 8.2 6.4 9.1 5.2 10 1.6 7 0 7 -1.6 7-5.2 10-6.4 9.1-7.6 8.2-5.4 4.5-5.8 3-6.2 1.5-10.2-1-9.8-2.4-9.4-3.8-5.2-3-3.9-3.9-2.5-4.8-1.5-9.4 0-9.4Z"
      fill={fill}
      {...line}
      strokeWidth={line.strokeWidth * (10 / r)}
    />
  );
}

type FaceProps = {
  x: number;
  y: number;
  /** Distance from the middle to each eye */
  gap?: number;
  scale?: number;
  mood?: "happy" | "sleepy" | "curious";
  mouth?: boolean;
  blush?: boolean;
  /** Seconds, so a group never blinks in unison */
  blink?: number;
};

export function Face({
  x,
  y,
  gap = 5,
  scale = 1,
  mood = "happy",
  mouth = true,
  blush = true,
  blink = 0,
}: FaceProps) {
  const g = gap / scale;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {blush ? (
        <g fill="#EE9DBB" opacity="0.6">
          <ellipse cx={-g - 2.4} cy="3.3" rx="2.1" ry="1.3" />
          <ellipse cx={g + 2.4} cy="3.3" rx="2.1" ry="1.3" />
        </g>
      ) : null}
      {mood === "sleepy" ? (
        <g stroke={INK} strokeWidth="1.25" fill="none" strokeLinecap="round">
          <path d={`M${-g - 2} 0q2 1.9 4 0`} />
          <path d={`M${g - 2} 0q2 1.9 4 0`} />
        </g>
      ) : (
        <g
          className="sprite-blink"
          style={{ animationDelay: `${-blink}s` } as CSSProperties}
        >
          {[-g, g].map((ex) => (
            <g key={ex}>
              <ellipse
                cx={ex}
                cy="0"
                rx={mood === "curious" ? 2.3 : 1.9}
                ry={mood === "curious" ? 2.9 : 2.4}
                fill={INK}
              />
              <circle cx={ex + 0.7} cy="-0.9" r="0.8" fill="#FFFFFF" />
              <circle
                cx={ex - 0.7}
                cy="0.9"
                r="0.4"
                fill="#FFFFFF"
                opacity="0.8"
              />
            </g>
          ))}
        </g>
      )}
      {mouth ? (
        <path
          d="M-1.7 3q1.7 1.7 3.4 0"
          stroke={INK}
          strokeWidth="1.1"
          fill="none"
          strokeLinecap="round"
        />
      ) : null}
    </g>
  );
}

/** A small patch of ground, so nothing rooted ever floats on its own. */
export function Islet({ id, children }: { id: string; children?: ReactNode }) {
  return (
    <>
      <path
        d="M12 54.5c2 4.6 9 7.6 20 7.6s18-3 20-7.6z"
        fill={`url(#${id}-lavender)`}
        {...line}
      />
      <ellipse
        cx="32"
        cy="54"
        rx="20.4"
        ry="4.4"
        fill={`url(#${id}-mint)`}
        {...line}
      />
      <path
        d="M17 53.4l-.9-2.6M18.6 53.2l.4-2.7M46.6 53.6l1-2.5M45 53.4l-.5-2.6"
        stroke="#84B48C"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {children}
    </>
  );
}

export function Shadow({ rx = 12 }: { rx?: number }) {
  return (
    <ellipse cx="32" cy="58.4" rx={rx} ry="2.3" fill="#4A3B73" opacity="0.15" />
  );
}

/** Five rounded petals that read as a star. */
export function StarBloom({
  x,
  y,
  r,
  fill,
  petals = 5,
}: {
  x: number;
  y: number;
  r: number;
  fill: string;
  petals?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 11})`}>
      {Array.from({ length: petals }, (_, i) => (
        <path
          key={i}
          d="M0 0C-5.2-3-4.4-8.4 0-11.4 4.4-8.4 5.2-3 0 0Z"
          transform={`rotate(${(360 / petals) * i})`}
          fill={fill}
          {...line}
        />
      ))}
      <circle r="2.9" fill="#F9DB7C" stroke="#E0AE44" strokeWidth="0.7" />
      <circle cx="-0.8" cy="-0.9" r="0.8" fill="#FFFBEA" />
    </g>
  );
}

export function Mushroom({
  id,
  x,
  y,
  scale = 1,
  cap,
  face,
  blink = 0,
  tilt = 0,
}: {
  id: string;
  x: number;
  y: number;
  scale?: number;
  cap: Tone;
  face?: boolean;
  blink?: number;
  tilt?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
      <path
        d="M-4.4-13C-4.2-7-6-3-5.2-.6-4.4 1.3 4.4 1.3 5.2-.6 6-3 4.2-7 4.4-13Z"
        fill={`url(#${id}-stem)`}
        {...line}
      />
      <path
        d="M-12.4-12.6C-13-21-6.4-26.4 0-26.4S13-21 12.4-12.6C12.2-10-12.2-10-12.4-12.6Z"
        fill={`url(#${id}-${cap})`}
        {...line}
      />
      <g fill="#FFFDF6" opacity="0.86">
        <ellipse cx="-5.4" cy="-18.6" rx="2.3" ry="1.9" />
        <ellipse cx="3" cy="-21.6" rx="1.9" ry="1.5" />
        <ellipse cx="7.2" cy="-15.8" rx="1.6" ry="1.4" />
      </g>
      {face ? (
        <Face x={0} y={-7.2} gap={2.4} scale={0.62} blink={blink} />
      ) : null}
    </g>
  );
}

export function Cloud({
  x,
  y,
  scale = 1,
  fill,
}: {
  x: number;
  y: number;
  scale?: number;
  fill: string;
}) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${scale})`}
      d="M-14 7C-19.6 7-20.6-.6-15-2-15.6-8.6-7-11-3.8-6.4-.6-12.6 9.4-11 9.6-4 15.6-6 19.6 0 16.4 4.2 15.4 6.4 13 7 11 7Z"
      fill={fill}
      {...line}
      strokeWidth={line.strokeWidth / scale}
    />
  );
}
