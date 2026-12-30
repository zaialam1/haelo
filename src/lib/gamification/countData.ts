import type { SupabaseClient } from "@supabase/supabase-js";
import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import { PLANET_IDS } from "@/lib/gamification/config";
import { countVoiceSessions, type MilestoneCounts } from "@/lib/gamification/countMilestones";
import type { EligibleSessionLite } from "@/lib/gamification/types";

/** Read-only extra counts. A failed read counts as zero, which awards nothing. */
export async function loadExtraCounts(supabase: SupabaseClient, userId: string, sessions: EligibleSessionLite[], reader = supabase) {
  const [thoughts, placed] = await Promise.all([
    supabase.from("sessions").select("id").eq("user_id", userId).eq("status", "completed").not("user_reflection", "is", null),
    reader.from("universe_slot_assignments").select("planet, cosmetic_key").eq("user_id", userId),
  ]);
  const eligible = new Set(sessions.map((s) => s.id));
  const live = (placed.data ?? []).filter((r) => r.cosmetic_key && getCosmeticByKey(r.cosmetic_key));
  return {
    voiceSessions: countVoiceSessions(sessions),
    thoughts: (thoughts.data ?? []).filter((r) => eligible.has(r.id)).length,
    decorations: live.length,
    decoratedPlanets: PLANET_IDS.filter((id) => live.some((r) => r.planet === id)).length,
  } satisfies Partial<MilestoneCounts>;
}
