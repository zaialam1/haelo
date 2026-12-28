"use client";

import { useRouter } from "next/navigation";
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
  const router = useRouter();

  return (
    <RecordingSession
      planet={planet}
      prompt={prompt}
      firstSession={firstSession}
      showIntro={showIntro}
      onSkip={() => {
        router.push(
          `/session/${planet}?skip=${encodeURIComponent(prompt.id)}`,
        );
      }}
    />
  );
}
