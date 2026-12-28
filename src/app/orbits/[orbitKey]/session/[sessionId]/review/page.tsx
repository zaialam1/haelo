import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { OrbitProgressConstellation } from "@/components/orbits/OrbitProgressConstellation";
import { OrbitSessionShell } from "@/components/orbits/OrbitSessionShell";
import { SessionReviewClient } from "@/components/session/SessionReviewClient";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { getOrbitByKey, getOrbitQuestionByKey } from "@/lib/orbits/catalog";
import { PLANET_LABEL } from "@/lib/orbits/ui";
import { getSessionDetailForUser } from "@/lib/sessions/getSession";
import { createClient } from "@/lib/supabase/server";

type PageProps = {
  params: Promise<{ orbitKey: string; sessionId: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { orbitKey } = await params;
  const orbit = getOrbitByKey(orbitKey);
  return {
    title: orbit
      ? `${orbit.title} · Review | Halo`
      : "Scenario review | Halo",
  };
}

export default async function OrbitSessionReviewPage({ params }: PageProps) {
  const { orbitKey, sessionId } = await params;
  const orbit = getOrbitByKey(orbitKey);
  if (!orbit || !orbit.isActive) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      `/login?next=${encodeURIComponent(`/orbits/${orbitKey}/session/${sessionId}/review`)}`,
    );
  }

  const session = await getSessionDetailForUser(sessionId, user.id);
  if (
    !session ||
    session.source !== "orbit" ||
    session.orbit_key !== orbitKey
  ) {
    notFound();
  }

  const question = session.orbit_question_key
    ? getOrbitQuestionByKey(session.orbit_question_key)
    : undefined;

  const hasSecond = session.session_attempts.some((a) => a.attempt_number === 2);
  if (hasSecond && session.status === "in_progress") {
    redirect(`/orbits/${orbitKey}/session/${sessionId}/compare`);
  }

  const completedCount = question ? question.sequenceNumber - 1 : 0;

  return (
    <OrbitSessionShell planet={orbit.homePlanet}>
      {question ? (
        <div className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              className="text-[0.75rem] font-medium"
              style={{ color: "var(--foreground-muted)" }}
            >
              {orbit.title}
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
          <div className="mt-3">
            <OrbitProgressConstellation
              current={question.sequenceNumber}
              completedCount={completedCount}
            />
          </div>
        </div>
      ) : null}
      <SessionReviewClient
        planet={session.planet}
        sessionId={sessionId}
        initialSession={session}
        orbitKey={orbitKey}
        eyebrowLabel={PLANET_LABEL[orbit.homePlanet]}
      />
    </OrbitSessionShell>
  );
}
