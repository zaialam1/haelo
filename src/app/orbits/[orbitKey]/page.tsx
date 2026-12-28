import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeBottomNav } from "@/components/home/HomeBottomNav";
import { HomeNavWithRole } from "@/components/home/HomeNavWithRole";
import { OrbitDetail } from "@/components/orbits/OrbitDetail";
import { getOrbitByKey } from "@/lib/orbits/catalog";
import { getUserOrbitProgress } from "@/lib/orbits/progress";
import { listOrbitProgressSessions } from "@/lib/orbits/runtime";
import { createClient } from "@/lib/supabase/server";

type OrbitDetailPageProps = {
  params: Promise<{ orbitKey: string }>;
};

export async function generateMetadata({
  params,
}: OrbitDetailPageProps): Promise<Metadata> {
  const { orbitKey } = await params;
  const orbit = getOrbitByKey(orbitKey);
  return {
    title: orbit ? `${orbit.title} | Halo` : "Scenario | Halo",
    description: orbit?.shortDescription,
  };
}

export default async function OrbitDetailPage({ params }: OrbitDetailPageProps) {
  const { orbitKey } = await params;
  const orbit = getOrbitByKey(orbitKey);
  if (!orbit || !orbit.isActive) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const progress = user
    ? await getUserOrbitProgress(user.id, orbit.orbitKey)
    : null;
  const sessions =
    user && progress
      ? await listOrbitProgressSessions(user.id, progress.id)
      : [];
  const completedQuestionKeys = sessions
    .filter((session) => session.status === "completed" && session.orbit_question_key)
    .map((session) => session.orbit_question_key as string);

  return (
    <div className="orbits-page relative min-h-dvh w-full overflow-x-hidden">
      <div
        className="universe-nebula-stars pointer-events-none absolute inset-0 z-0 opacity-45"
        aria-hidden="true"
      />
      <div
        className="universe-nebula-haze pointer-events-none absolute inset-0 z-0"
        aria-hidden="true"
      />
      <div
        className="orbits-page-depth pointer-events-none absolute inset-0 z-0"
        aria-hidden="true"
      />

      <HomeNavWithRole />
      <main className="relative z-10 w-full pb-28 pt-16 sm:pt-20">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-8 lg:px-12">
          <OrbitDetail
            orbit={orbit}
            progress={progress}
            signedIn={Boolean(user)}
            completedQuestionKeys={completedQuestionKeys}
          />
        </div>
      </main>
      <HomeBottomNav />
    </div>
  );
}
