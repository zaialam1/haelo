import type { Metadata } from "next";
import { SessionCompleteClient } from "@/components/session/SessionCompleteClient";
import {
  loadStardustBalance,
  loadStardustEarnedForSession,
} from "@/lib/cosmetics/data";
import {
  loadOwnedSession,
  SessionNotFound,
  SessionShell,
} from "@/lib/sessions/loadSessionPage";
import { ensureFirstStardust } from "@/lib/gamification/ensureFirstStardust";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type PageProps = {
  params: Promise<{ planet: string; sessionId: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Session Complete | Halo" };
}

export default async function SessionCompletePage({ params }: PageProps) {
  const { planet: planetParam, sessionId } = await params;
  const loaded = await loadOwnedSession(planetParam, sessionId);

  if (!loaded.ok) {
    return (
      <SessionNotFound
        href={loaded.kind === "invalid_planet" ? "/home" : `/${planetParam}`}
      />
    );
  }

  const { planet, session, userId } = loaded.data;

  if (session.status !== "completed") {
    const supabase = await createClient();
    await supabase
      .from("sessions")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", sessionId)
      .eq("user_id", userId);
  }

  // Covers sessions completed here, or whose reward step was interrupted.
  let firstStardust = 0;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user && !user.is_anonymous && user.id === userId) {
      firstStardust = await ensureFirstStardust(createAdminClient(), supabase, userId, sessionId);
    }
  } catch (e) {
    console.error("[gamification] completion check failed:", e);
  }

  const [stardustEarned, stardustBalance] = await Promise.all([
    loadStardustEarnedForSession(userId, sessionId),
    loadStardustBalance(userId),
  ]);

  return (
    <SessionShell planet={planet}>
      <SessionCompleteClient
        sessionId={sessionId}
        planet={planet}
        alreadyInJourney
        promptText={session.prompt_text_snapshot}
        stardustEarned={firstStardust || stardustEarned}
        firstReward={firstStardust > 0}
        stardustBalance={stardustBalance}
        completedHere={session.status !== "completed"}
      />
    </SessionShell>
  );
}
