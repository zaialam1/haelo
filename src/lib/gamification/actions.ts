"use server";

import { revalidatePath } from "next/cache";

import { ensureFirstStardust } from "@/lib/gamification/ensureFirstStardust";
import { processGamificationEvent } from "@/lib/gamification/process";
import type {
  GamificationEvent,
  ProcessGamificationResult,
} from "@/lib/gamification/types";
import {
  GamificationAnalyticsEvents,
  trackGamificationEvent,
} from "@/lib/gamification/analytics";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const emptyResult: ProcessGamificationResult = {
  processed: false,
  alreadyProcessed: false,
  weekly: null,
  weeklyJustCompleted: false,
  planetStagesChanged: [],
  rewardsUnlocked: [],
  milestonesUnlocked: [],
  reveals: [],
  stardustGranted: 0,
};

/**
 * Links preload whole pages. Without this, pages preloaded before a reward
 * keep showing the old Stardust balance and progress.
 */
function refreshRewardedPages() {
  for (const path of ["/home", "/decorate", "/journey", "/milestones", "/my-voice", "/practice", "/connect", "/stand", "/explore", "/express"]) {
    revalidatePath(path);
  }
}

/** For rewards credited while a page was rendering. */
export async function refreshRewardedPagesAction(): Promise<void> {
  refreshRewardedPages();
}

export async function runGamificationEventAction(
  event: GamificationEvent,
): Promise<ProcessGamificationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return emptyResult;

  try {
    return await awardAndRecord(supabase, user.id, event);
  } finally {
    // The session is completed even when this run added no Stardust.
    refreshRewardedPages();
  }
}

async function awardAndRecord(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  event: GamificationEvent,
): Promise<ProcessGamificationResult> {
  try {
    const admin = createAdminClient();
    const result = await processGamificationEvent(admin, userId, event);
    if (event.type !== "session_completed") return result;
    try {
      const firstStardust = await ensureFirstStardust(admin, supabase, userId, event.sessionId);
      // Only a fresh completion celebrates; finishing again stays quiet.
      return result.alreadyProcessed ? result : { ...result, firstStardust };
    } catch (e) {
      console.error("[gamification] first Stardust check failed:", e);
      return result;
    }
  } catch (e) {
    console.error("[gamification] process failed:", e);
    return emptyResult;
  }
}

export async function markGamificationRevealsViewedAction(
  revealIds: string[],
): Promise<void> {
  if (revealIds.length === 0) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const now = new Date().toISOString();
  await supabase
    .from("user_gamification_reveals")
    .update({ viewed_at: now })
    .eq("user_id", user.id)
    .in("id", revealIds);

  trackGamificationEvent(GamificationAnalyticsEvents.DISCOVERY_VIEWED, {
    count: revealIds.length,
    userId: user.id,
  });
}

export async function markCelestialRewardViewedAction(
  rewardId: string,
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("user_celestial_rewards")
    .update({ viewed_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("id", rewardId);
}

export async function markMilestoneViewedAction(
  milestoneId: string,
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("user_milestones")
    .update({ viewed_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("id", milestoneId);
}

/** Mark that the user intentionally started Try the Experiment. */
export async function markExperimentIntentAction(
  sessionId: string,
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  trackGamificationEvent(GamificationAnalyticsEvents.EXPERIMENT_STARTED, {
    sessionId,
    userId: user?.id,
  });
}

/**
 * Persist experiment_tried_at when attempt 2 is saved via Try the Experiment.
 * Safe to call more than once.
 */
export async function markExperimentTriedAction(
  sessionId: string,
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const now = new Date().toISOString();
  const { data } = await supabase
    .from("sessions")
    .update({ experiment_tried_at: now })
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .is("experiment_tried_at", null)
    .select("id")
    .maybeSingle();

  if (data) {
    await processGamificationEvent(createAdminClient(), user.id, {
      type: "experiment_completed",
      sessionId,
    });
  }
}
