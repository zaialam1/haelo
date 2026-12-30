import { loadExtraCounts } from "@/lib/gamification/countData";
import { syncCountMilestones } from "@/lib/gamification/process";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildCollection, type CollectionItem } from "@/lib/gamification/collection";
import { planetCounts } from "@/lib/gamification/discoveries";
import { isEligibleReflection, isExperimentTry } from "@/lib/gamification/eligibility";
import type { EligibleSessionLite } from "@/lib/gamification/types";
import { createClient } from "@/lib/supabase/server";

/** Records any newly added milestones already earned, then reads the collection. */
export async function loadMilestoneCollection(userId: string): Promise<CollectionItem[] | null> {
  const supabase = await createClient();
  try {
    await syncCountMilestones(createAdminClient(), userId, "catchUp", supabase);
  } catch (e) {
    console.error("[milestones] catch-up failed:", e);
  }
  const [milestones, rewards, sessions, scenarios, weekly] = await Promise.all([
    supabase.from("user_milestones").select("milestone_key, title, body, unlocked_at").eq("user_id", userId),
    supabase.from("user_celestial_rewards").select("reward_key, title, description, unlocked_at").eq("user_id", userId),
    supabase.from("sessions").select("id, planet, status, source, experiment_tried_at, orbit_question_key, user_orbit_progress_id").eq("user_id", userId).eq("status", "completed"),
    supabase.from("user_orbit_progress").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "completed"),
    supabase.from("weekly_voice_progress").select("*", { count: "exact", head: true }).eq("user_id", userId).not("completed_at", "is", null),
  ]);
  const failed = [milestones, rewards, sessions, scenarios, weekly].find((r) => r.error);
  if (failed) {
    console.error("[milestones] load failed:", failed.error?.message);
    return null;
  }
  const eligible = ((sessions.data ?? []) as EligibleSessionLite[]).filter((s) => isEligibleReflection(s));
  return buildCollection(
    [
      ...(rewards.data ?? []).map((r) => ({ key: r.reward_key, title: r.title, body: r.description, unlockedAt: r.unlocked_at })),
      ...(milestones.data ?? []).map((m) => ({ key: m.milestone_key, title: m.title, body: m.body, unlockedAt: m.unlocked_at })),
    ],
    {
      ...(await loadExtraCounts(supabase, userId, eligible)),
      byPlanet: planetCounts(eligible),
      experiments: eligible.filter((s) => isExperimentTry(s.experiment_tried_at)).length,
      scenarios: scenarios.count ?? 0,
      weeklyGoals: weekly.count ?? 0,
    },
  );
}
