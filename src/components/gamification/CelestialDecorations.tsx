/**
 * Unlocked celestial decorations layered into the Universe map.
 * Secondary to planets — never block navigation.
 */

import type { CSSProperties } from "react";
import { RewardSprite } from "@/components/gamification/RewardSprite";
import type { UserCelestialReward } from "@/lib/gamification/types";
import { REWARD_SPOTS, SCENARIO_SPOTS } from "@/lib/home/rewardSpots";

type CelestialDecorationsProps = {
  rewards: UserCelestialReward[];
};

export function CelestialDecorations({ rewards }: CelestialDecorationsProps) {
  if (rewards.length === 0) return null;

  // Cap density — prefer older unlocked first, then newest if under cap
  const shown = rewards.slice(0, 14);

  let scenario = 0;
  const placed = shown.map((reward) => ({
    reward,
    spot:
      REWARD_SPOTS[reward.rewardKey] ??
      SCENARIO_SPOTS[scenario++ % SCENARIO_SPOTS.length]!,
  }));

  return (
    <div
      className="universe-stage pointer-events-none z-[1]"
      aria-hidden="false"
    >
      <ul className="sr-only">
        {shown.map((r) => (
          <li key={r.id}>
            New decoration: {r.title}
            {r.description ? `. ${r.description}` : ""}
          </li>
        ))}
      </ul>

      {placed.map(({ reward, spot }) => (
        <span
          key={reward.id}
          className="celestial-decoration absolute"
          style={
            {
              "--spot-x": `${spot.wide[0]}%`,
              "--spot-y": `${spot.wide[1]}%`,
              "--spot-tablet-x": `${spot.tablet[0]}%`,
              "--spot-tablet-y": `${spot.tablet[1]}%`,
              "--spot-phone-x": `${spot.phone[0]}%`,
              "--spot-phone-y": `${spot.phone[1]}%`,
            } as CSSProperties
          }
          title={reward.title}
        >
          <RewardSprite
            rewardKey={reward.rewardKey}
            rewardType={reward.rewardType}
            planet={reward.planet}
          />
        </span>
      ))}
    </div>
  );
}
