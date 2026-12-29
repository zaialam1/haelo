import type { SupabaseClient } from "@supabase/supabase-js";
import { STARDUST_FIRST_OF_DAY_BONUS, STARDUST_SESSION } from "@/lib/cosmetics/config";
import { creditStardust } from "@/lib/cosmetics/wallet";
import { isEligibleReflection } from "@/lib/gamification/eligibility";
import { firstStardustCopy, readFirstStardust } from "@/lib/gamification/firstStardust";
import { formatLocalDateKey } from "@/lib/gamification/week";
import { isNotificationCategoryEnabled } from "@/lib/preferences/types";
import { getPreferencesWith } from "@/lib/preferences/withClient";

/** Only sessions finished recently are repaired, so old history is never back-paid. */
const REPAIR_WINDOW_MS = 60 * 60 * 1000;

/**
 * Runs after the normal reward pipeline. `reader` is the user’s own client,
 * because only the owner can read the ledger.
 * Makes sure a first eligible session is credited and recorded once on the
 * first_session milestone. Every write reuses an existing unique key.
 * Returns the Stardust earned when this session is the user's first.
 */
export async function ensureFirstStardust(
  admin: SupabaseClient,
  reader: SupabaseClient,
  userId: string,
  sessionId: string,
): Promise<number> {
  const { data: milestone, error: milestoneError } = await admin
    .from("user_milestones")
    .select("id, source_metadata, unlocked_at")
    .eq("user_id", userId)
    .eq("milestone_key", "first_session")
    .maybeSingle();
  if (milestoneError) return 0;
  const recorded = readFirstStardust(milestone?.source_metadata);
  if (recorded) return recorded.sessionId === sessionId ? recorded.amount : 0;

  const recent = (at: string | null | undefined) =>
    Boolean(at) && Date.now() - Date.parse(at as string) < REPAIR_WINDOW_MS;
  if (milestone && !recent(milestone.unlocked_at)) return 0;

  const { data: session } = await admin
    .from("sessions")
    .select("id, status, source, completed_at")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!session || !recent(session.completed_at)) return 0;
  if (!isEligibleReflection({ status: session.status, source: session.source })) return 0;

  const baseKey = `session:${sessionId}:base`;
  const { data: credits, error: ledgerError } = await reader
    .from("stardust_ledger")
    .select("ref_key, amount")
    .eq("user_id", userId)
    .eq("reason", "session_completed")
    .order("created_at", { ascending: true })
    .limit(1);
  if (ledgerError) return 0;
  if (credits?.[0] && credits[0].ref_key !== baseKey) return 0;

  // Same keys as the pipeline, so a repeat call credits nothing.
  const dayKey = `day_bonus:${formatLocalDateKey(new Date(session.completed_at))}`;
  const base = await creditStardust(userId, STARDUST_SESSION, "session_completed", baseKey);
  const bonus = await creditStardust(userId, STARDUST_FIRST_OF_DAY_BONUS, "first_of_day", dayKey);
  if (!base.ok || !bonus.ok) return 0;

  const { data: rows } = await reader
    .from("stardust_ledger")
    .select("amount")
    .eq("user_id", userId)
    .in("ref_key", [baseKey, dayKey]);
  const amount = (rows ?? []).reduce((sum, row) => sum + Math.max(0, row.amount as number), 0);
  if (amount <= 0) return 0;

  const { title, body } = firstStardustCopy(amount);
  const source_metadata = { ...(milestone?.source_metadata ?? {}), firstStardust: amount, sessionId };
  const saved = milestone
    ? await admin.from("user_milestones").update({ title, body, source_metadata }).eq("id", milestone.id).select("id").maybeSingle()
    : await admin
        .from("user_milestones")
        .insert({ user_id: userId, milestone_key: "first_session", title, body, category: "exploration", source_metadata })
        .select("id")
        .maybeSingle();
  if (!saved.data) {
    // A parallel request may have won the insert.
    const { data: winner } = await admin
      .from("user_milestones").select("source_metadata")
      .eq("user_id", userId).eq("milestone_key", "first_session").maybeSingle();
    const other = readFirstStardust(winner?.source_metadata);
    return other?.sessionId === sessionId ? other.amount : 0;
  }

  const reveal = { title, body, payload: { milestoneKey: "first_session", category: "exploration", firstStardust: amount } };
  await admin.from("user_gamification_reveals").upsert(
    { user_id: userId, reveal_key: "milestone:first_session", reveal_type: "milestone", priority: "deferred", ...reveal },
    { onConflict: "user_id,reveal_key", ignoreDuplicates: true },
  );
  await admin.from("user_gamification_reveals").update(reveal)
    .eq("user_id", userId).eq("reveal_key", "milestone:first_session").is("viewed_at", null);

  if (!milestone) {
    const prefs = await getPreferencesWith(admin, userId);
    if (isNotificationCategoryEnabled(prefs, "milestones_discoveries")) {
      await admin.from("notifications").insert({ user_id: userId, type: "milestone_moment", reference_id: saved.data.id });
    }
  }
  return amount;
}
