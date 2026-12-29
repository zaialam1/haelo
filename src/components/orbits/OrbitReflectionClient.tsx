"use client";

import { RecordingSession } from "@/components/recording/RecordingSession";
import { OrbitProgressConstellation } from "@/components/orbits/OrbitProgressConstellation";
import { TransitionLink } from "@/components/transitions/TransitionLink";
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
      displayPlanet={orbit.homePlanet}
      prompt={{ id: question.questionKey, text: question.prompt }}
      explanation={question.explanation}
      eyebrowLabel={`Guided scenario · ${PLANET_LABEL[orbit.homePlanet]}`}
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
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p
              className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
              style={{ color: "var(--foreground-muted)" }}
            >
              Question {question.sequenceNumber} of 6
            </p>
            <TransitionLink
              href={`/orbits/${orbit.orbitKey}`}
              variant="fade"
              className="text-[0.75rem] font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{ color: "var(--violet)" }}
            >
              See questions
            </TransitionLink>
          </div>
        </div>
      }
    />
  );
}
