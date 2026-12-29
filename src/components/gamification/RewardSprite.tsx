import type { ReactNode } from "react";
import {
  Cloud,
  Face,
  PlumpStar,
  Star,
  StarBloom,
  Tones,
  line,
  type Tone,
} from "@/components/cosmetics/spriteKit";
import type { UserCelestialReward } from "@/lib/gamification/types";

type Art =
  | "moon"
  | "triad"
  | "pinwheel"
  | "lantern"
  | "thread"
  | "compass"
  | "flame"
  | "bubble"
  | "bloom"
  | "mobile"
  | "grand_mobile"
  | "comet"
  | "ringed"
  | "cloud";

type Look = { art: Art; tone?: Tone };

/** Every named reward has its own drawing. */
const BY_KEY: Record<string, Look> = {
  first_orbit_moon: { art: "moon" },
  weekly_triad: { art: "triad" },
  four_winds: { art: "pinwheel" },
  stand_lantern: { art: "lantern", tone: "plum" },
  connect_thread: { art: "thread" },
  explore_compass: { art: "compass" },
  express_flare: { art: "flame" },
  experiment_spark: { art: "bubble" },
  first_evolution_bloom: { art: "bloom" },
  voice_25: { art: "mobile" },
  voice_50: { art: "grand_mobile" },
  region_friendships_people: { art: "comet", tone: "sky" },
  region_speaking_up: { art: "comet", tone: "plum" },
  region_figuring_things_out: { art: "comet", tone: "peach" },
  region_putting_yourself_out_there: { art: "comet", tone: "rose" },
};

/** Scenario rewards share a type, and take their planet's color. */
const BY_TYPE: Record<UserCelestialReward["rewardType"], Art> = {
  moon: "moon",
  comet: "comet",
  ring: "ringed",
  nebula: "cloud",
  aurora: "cloud",
  constellation: "triad",
  star_cluster: "triad",
  orbiting_light: "lantern",
  satellite: "compass",
};

const PLANET_TONE: Record<string, Tone> = {
  express: "rose",
  stand: "plum",
  connect: "sky",
  explore: "peach",
};

export function RewardSprite({
  rewardKey,
  rewardType,
  planet,
}: Pick<UserCelestialReward, "rewardKey" | "rewardType" | "planet">) {
  const look = BY_KEY[rewardKey] ?? { art: BY_TYPE[rewardType] ?? "triad" };
  const tone = look.tone ?? (planet && PLANET_TONE[planet]) ?? "lavender";
  const id = `reward-${rewardKey.replace(/[^\w-]/g, "-")}`;

  return (
    <svg viewBox="0 0 64 64" className="size-full overflow-visible" aria-hidden="true">
      <Tones
        id={id}
        use={["lavender", "cream", "rose", "gold", "plum", "sky", "mint", "peach"]}
      />
      {draw(look.art, tone, (t) => `url(#${id}-${t})`)}
    </svg>
  );
}

function draw(art: Art, tone: Tone, fill: (tone: Tone) => string): ReactNode {
  switch (art) {
    case "moon":
      return (
        <g className="sprite-sway">
          <path
            d="M40 9A24 24 0 1 0 55 43A20 20 0 0 1 40 9Z"
            fill={fill("gold")}
            {...line}
          />
          <Face x={24} y={35} gap={4.6} mood="sleepy" />
          <Star x={49} y={22} r={6} twinkle={0.8} />
        </g>
      );

    case "triad":
      return (
        <>
          <path
            d="M15 44L32 17L50 42"
            fill="none"
            stroke="#C9B8EA"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeDasharray="0.5 4"
          />
          <g className="sprite-bob">
            <PlumpStar x={32} y={19} r={14} fill={fill("gold")} />
            <Face x={32} y={19} gap={3.4} scale={0.8} />
          </g>
          <PlumpStar x={15} y={45} r={9.5} fill={fill("rose")} />
          <PlumpStar x={50} y={44} r={9.5} fill={fill("lavender")} />
        </>
      );

    case "pinwheel":
      return (
        <g className="sprite-sway">
          {(["rose", "plum", "peach", "sky"] as const).map((t, i) => (
            <path
              key={t}
              transform={`translate(32 32) rotate(${i * 90})`}
              d="M0 0C-3-10 0-22 10-25C19-22 18-9 0 0Z"
              fill={fill(t)}
              {...line}
            />
          ))}
          <circle cx="32" cy="32" r="8" fill={fill("gold")} {...line} />
          <Face x={32} y={31.4} gap={2.7} scale={0.68} />
        </g>
      );

    case "lantern":
      return (
        <g className="sprite-swing sprite-swing--top">
          <circle
            cx="32"
            cy="37"
            r="24"
            fill="#F9DB7C"
            opacity="0.24"
            className="sprite-glow"
          />
          <path d="M32 6q-6 5 0 10" fill="none" {...line} strokeWidth="1.6" />
          <path
            d="M18 26C18 18 46 18 46 26L49 44C49 54 15 54 15 44Z"
            fill={fill("gold")}
            {...line}
          />
          <path d="M22 16h20l3 7H19Z" fill={fill(tone)} {...line} />
          <path d="M20 50h24l-3 6H23Z" fill={fill(tone)} {...line} />
          <Face x={32} y={36} gap={5} />
        </g>
      );

    case "thread":
      return (
        <>
          <path
            d="M14 42C22 56 30 44 32 34C34 22 22 16 21 25C20 33 32 37 32 37C32 37 45 33 43 25C41 16 30 22 32 34C34 44 43 54 51 40"
            fill="none"
            stroke="#DD8BAE"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <g className="sprite-bob">
            <PlumpStar x={13} y={39} r={11} fill={fill("sky")} />
            <Face x={13} y={39} gap={2.8} scale={0.66} />
          </g>
          <g className="sprite-bob" style={{ animationDelay: "-1.6s" }}>
            <PlumpStar x={51} y={38} r={11} fill={fill("rose")} />
            <Face x={51} y={38} gap={2.8} scale={0.66} blink={2} />
          </g>
        </>
      );

    case "compass":
      return (
        <g className="sprite-sway">
          <circle cx="32" cy="11" r="4.6" fill="none" {...line} strokeWidth="2" />
          <circle cx="32" cy="37" r="22" fill={fill("gold")} {...line} />
          <circle cx="32" cy="37" r="17" fill={fill("cream")} {...line} />
          <path d="M43 24L35 39L29 35Z" fill={fill("peach")} {...line} />
          <path d="M21 50L29 35L35 39Z" fill={fill("lavender")} {...line} />
          <circle cx="32" cy="37" r="2.2" fill="#6A5896" />
          <Star x={51} y={17} r={5} twinkle={1.4} />
        </g>
      );

    case "flame":
      return (
        <g className="sprite-sway">
          <path
            d="M32 5C37 16 51 23 49 40C48 52 40 59 32 59S16 52 15 40C14 31 20 27 22 19C26 22 28 25 28 28C32 22 33 14 32 5Z"
            fill={fill("rose")}
            {...line}
          />
          <path
            d="M33 27C37 34 42 37 41 45C40 52 36 55 32 55S24 52 23 45C23 39 30 36 33 27Z"
            fill={fill("peach")}
            opacity="0.95"
          />
          <Face x={32} y={44} gap={4.2} scale={0.9} />
        </g>
      );

    case "bubble":
      return (
        <g className="sprite-bob">
          <path
            d="M14 12H50C56 12 59 16 59 22V37C59 43 56 47 50 47H32L20 57L22 47H14C8 47 5 43 5 37V22C5 16 8 12 14 12Z"
            fill={fill("lavender")}
            {...line}
          />
          <PlumpStar x={32} y={30} r={14} fill={fill("gold")} />
          <Face x={32} y={30} gap={3.4} scale={0.8} mood="curious" />
        </g>
      );

    case "bloom":
      return (
        <>
          <g className="sprite-sway">
            <StarBloom x={32} y={26} r={23} petals={6} fill={fill("rose")} />
            <circle cx="32" cy="26" r="8.4" fill={fill("gold")} {...line} />
            <Face x={32} y={25.4} gap={2.9} scale={0.72} />
          </g>
          <Cloud x={31} y={53} scale={1.15} fill={fill("cream")} />
          <Star x={55} y={12} r={5} twinkle={0.4} />
          <Star x={8} y={18} r={3.6} twinkle={2} />
        </>
      );

    case "mobile":
    case "grand_mobile": {
      const grand = art === "grand_mobile";
      const drops = grand
        ? [
            { x: 12, y: 42, t: "rose" },
            { x: 22, y: 52, t: "gold" },
            { x: 32, y: 44, t: "lavender" },
            { x: 42, y: 54, t: "gold" },
            { x: 52, y: 42, t: "sky" },
          ]
        : [
            { x: 18, y: 44, t: "gold" },
            { x: 32, y: 53, t: "gold" },
            { x: 46, y: 43, t: "gold" },
          ];
      return (
        <>
          {drops.map((d, i) => (
            <g
              key={d.x}
              className="sprite-swing sprite-swing--top"
              style={{ animationDelay: `${-i * 0.9}s` }}
            >
              <path
                d={`M${d.x} 24V${d.y - 5}`}
                stroke="#A992D6"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <PlumpStar x={d.x} y={d.y} r={6.4} fill={fill(d.t as Tone)} />
            </g>
          ))}
          <Cloud
            x={32}
            y={20}
            scale={1.55}
            fill={fill(grand ? "lavender" : "cream")}
          />
          <Face x={31} y={21} gap={5} />
          {grand ? <Star x={52} y={7} r={6} twinkle={0.6} /> : null}
        </>
      );
    }

    case "comet":
      return (
        <g className="sprite-drift">
          <path
            d="M36 14C22 22 10 34 4 52C18 44 34 42 48 34Z"
            fill={fill(tone)}
            opacity="0.55"
          />
          <path
            d="M38 20C28 28 20 36 14 46C24 40 34 38 44 32Z"
            fill={fill("cream")}
            opacity="0.7"
          />
          <PlumpStar x={43} y={23} r={17} fill={fill(tone)} />
          <Face x={43} y={23} gap={4} scale={0.9} />
        </g>
      );

    case "ringed":
      return (
        <g className="sprite-bob">
          <ellipse
            cx="32"
            cy="33"
            rx="28"
            ry="8"
            transform="rotate(-18 32 33)"
            fill="none"
            stroke="#E9B645"
            strokeWidth="3.4"
          />
          <circle cx="32" cy="32" r="17" fill={fill(tone)} {...line} />
          <path
            d="M5.4 41.6C13 45.6 27 43.4 38.6 38.6 49 34.4 57 29 58.6 24.4"
            fill="none"
            stroke="#F9DB7C"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <Face x={31} y={28} gap={4.4} scale={0.9} />
        </g>
      );

    case "cloud":
      return (
        <g className="sprite-drift">
          <Cloud x={38} y={24} scale={1.15} fill={fill(tone)} />
          <Cloud x={28} y={40} scale={1.45} fill={fill("cream")} />
          <Face x={27} y={41} gap={4.8} mood="sleepy" />
          <Star x={55} y={46} r={4.6} twinkle={1} />
        </g>
      );
  }
}
