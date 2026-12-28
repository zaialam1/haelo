"use client";

import { RecordingSession } from "@/components/recording/RecordingSession";
import { OrbitProgressConstellation } from "@/components/orbits/OrbitProgressConstellation";
import { orbitSessionFlow } from "@/lib/sessions/sessionFlow";
import { PLANET_LABEL } from "@/lib/orbits/ui";
import type {
  OrbitDefinition,
  OrbitQuestionDefinition,
  UserOrbitProgressRow,
} from "@/lib/orbits/types";

export function OrbitReflectionClient({
  orbit,
  question,
  progress,
  completedCount,
  showIntro = false,
}: {
  orbit: OrbitDefinition;
  question: OrbitQuestionDefinition;
  progress: UserOrbitProgressRow;
  completedCount: number;
  showIntro?: boolean;
}) {
  const flow = orbitSessionFlow({
    orbitKey: orbit.orbitKey,
    planet: question.planet,
    orbitQuestionKey: question.questionKey,
    userOrbitProgressId: progress.id,
    orbitVersion: progress.orbit_version || orbit.version,
  });

  return (
    <RecordingSession
      planet={question.planet}
      prompt={{ id: question.questionKey, text: question.prompt }}
      explanation={question.explanation}
      flow={flow}
      showIntro={showIntro}
      headerSlot={
        <div>
          <p
            className="text-[0.75rem] font-medium"
            style={{ color: "var(--foreground-muted)" }}
          >
            {orbit.title}
          </p>
          <div className="mt-3">
            <OrbitProgressConstellation
              current={question.sequenceNumber}
              completedCount={completedCount}
            />
          </div>
          <p
            className="mt-3 text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
            style={{ color: "var(--foreground-muted)" }}
          >
            {PLANET_LABEL[question.planet]}
          </p>
        </div>
      }
    />
  );
}
