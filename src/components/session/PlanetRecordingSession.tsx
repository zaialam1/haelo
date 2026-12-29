"use client";

import { getVoicePlanetById } from "@/lib/home/voicePlanets";
import { useTransitionPush } from "@/components/transitions/useTransitionPush";
import {
  RecordingSession,
  type SessionPromptPayload,
} from "@/components/recording/RecordingSession";
import type { Planet } from "@/lib/prompts";

type PlanetRecordingSessionProps = {
  planet: Planet;
  prompt: SessionPromptPayload;
  firstSession?: boolean;
  showIntro?: boolean;
};

export function PlanetRecordingSession({
  planet,
  prompt,
  firstSession,
  showIntro,
}: PlanetRecordingSessionProps) {
  const push = useTransitionPush();

  return (
    <RecordingSession
      planet={planet}
      eyebrowLabel={`Practice question · ${getVoicePlanetById(planet)?.label ?? ""}`}
      prompt={prompt}
      firstSession={firstSession}
      showIntro={showIntro}
      onSkip={() => {
        push(
          `/session/${planet}?skip=${encodeURIComponent(prompt.id)}`,
        );
      }}
    />
  );
}
