"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Create the pending orbit analysis row after the owner finishes all six questions. */
export async function ensurePendingOrbitAnalysisAction(
  progressId: string,
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !progressId) return;

  const { data: progress } = await supabase
    .from("user_orbit_progress")
    .select("id, orbit_key, status, summative_analysis_id")
    .eq("id", progressId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!progress || progress.status !== "completed" || progress.summative_analysis_id) {
    return;
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("orbit_summative_analyses")
    .select("id")
    .eq("user_orbit_progress_id", progressId)
    .eq("user_id", user.id)
    .maybeSingle();

  let analysisId = existing?.id as string | undefined;
  if (!analysisId) {
    const { data: created } = await admin
      .from("orbit_summative_analyses")
      .insert({
        user_id: user.id,
        orbit_key: progress.orbit_key,
        user_orbit_progress_id: progressId,
        status: "pending",
        analysis_json: null,
        practice_prompt: null,
        version: 1,
      })
      .select("id")
      .single();
    analysisId = created?.id as string | undefined;
  }

  if (!analysisId) return;

  await admin
    .from("user_orbit_progress")
    .update({
      summative_analysis_id: analysisId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", progressId)
    .eq("user_id", user.id);
}
