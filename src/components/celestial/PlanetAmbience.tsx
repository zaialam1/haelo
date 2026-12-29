import type { CSSProperties } from "react";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";

const STAR =
  "M0 -10 Q1.7 -1.7 10 0 Q1.7 1.7 0 10 Q-1.7 1.7 -10 0 Q-1.7 -1.7 0 -10 Z";

function delay(seconds: number): CSSProperties {
  return { animationDelay: `${seconds}s` };
}

function Cloud({ className, style }: { className: string; style?: CSSProperties }) {
  return (
    <g className={className} style={style}>
      <path d="M4 14c-4 0-6-6-1-8 0-6 9-8 12-3 5-3 11 0 10 5 5 1 4 6-1 6Z" />
    </g>
  );
}

/**
 * Weather for each planet, in front of its surface. The planet underneath,
 * and its evolution stage, stay exactly as they are.
 *
 * Express: warm petals. Stand: a slow aurora ring.
 * Connect: drifting clouds. Explore: a light travelling its ring.
 */
export function PlanetAmbience({ planetId }: { planetId: VoicePlanetId }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`planet-ambience planet-ambience--${planetId}`}
      aria-hidden="true"
    >
      {planetId === "express"
        ? [
            { x: 10, y: 84, d: 0 },
            { x: 88, y: 72, d: -2.4 },
            { x: 30, y: 98, d: -4.6 },
            { x: 72, y: 94, d: -6.4 },
          ].map((p) => (
            <g key={p.d} transform={`translate(${p.x} ${p.y})`}>
              <path
                d="M0 -4.6C3.4 -3 3.4 2.6 0 4.4C-3.4 2.6 -3.4 -3 0 -4.6Z"
                className="ambience-petal"
                style={delay(p.d)}
              />
            </g>
          ))
        : null}

      {planetId === "stand" ? (
        <g transform="rotate(-20 50 50)">
          <ellipse cx="50" cy="50" rx="66" ry="17" className="ambience-aurora" />
          <ellipse
            cx="50"
            cy="50"
            rx="66"
            ry="17"
            pathLength={100}
            className="ambience-aurora-light"
          />
        </g>
      ) : null}

      {planetId === "connect" ? (
        <>
          <g transform="translate(-6 24)">
            <Cloud className="ambience-cloud" />
          </g>
          <g transform="translate(56 58) scale(1.15)">
            <Cloud className="ambience-cloud ambience-cloud--slow" style={delay(-6)} />
          </g>
        </>
      ) : null}

      {planetId === "explore" ? (
        <>
          <g transform="rotate(-18 50 50)">
            <ellipse
              cx="50"
              cy="50"
              rx="77"
              ry="21"
              pathLength={100}
              className="ambience-traveller"
            />
          </g>
          {[
            { x: 4, y: 14, s: 0.42, d: 0 },
            { x: 98, y: 30, s: 0.34, d: -1.7 },
            { x: 22, y: 96, s: 0.36, d: -3.1 },
          ].map((p) => (
            <g key={p.d} transform={`translate(${p.x} ${p.y}) scale(${p.s})`}>
              <path d={STAR} className="ambience-spark" style={delay(p.d)} />
            </g>
          ))}
        </>
      ) : null}
    </svg>
  );
}
