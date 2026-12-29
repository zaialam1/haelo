"use server";

import { requirePracticeEligible } from "@/lib/eligibility/server";
import { createClient } from "@/lib/supabase/server";
import { openMyVoiceForUser, regenerateMyVoiceForUser } from "./ensure";
import { trackMyVoiceEvent } from "./events";
import type { OpenMyVoiceResult } from "./types";
import { consumeRateLimit, RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";

/**
 * Open My Voice for the current authenticated user only.
 * Professionals cannot open another user's My Voice through this action.
 */
export async function openMyVoiceAction(): Promise<OpenMyVoiceResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: "unauthenticated",
      message: "Log in to open My Voice.",
    };
  }

  const eligibility = await requirePracticeEligible();
  if (!eligibility.ok) {
    return {
      ok: false,
      error: "not_eligible",
      message: eligibility.message,
    };
  }

  const openAllowed = await consumeRateLimit({
    bucket: "my_voice",
    subject: user.id,
    limit: 20,
    windowSeconds: 60 * 60,
  });
  if (!openAllowed) {
    return { ok: false, error: "not_eligible", message: RATE_LIMIT_MESSAGE };
  }

  const view = await openMyVoiceForUser({ userId: user.id });
  return { ok: true, view };
}

export async function retryMyVoiceAction(): Promise<OpenMyVoiceResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: "unauthenticated",
      message: "Log in to open My Voice.",
    };
  }

  const eligibility = await requirePracticeEligible();
  if (!eligibility.ok) {
    return {
      ok: false,
      error: "not_eligible",
      message: eligibility.message,
    };
  }

  const retryAllowed = await consumeRateLimit({
    bucket: "my_voice_retry",
    subject: user.id,
    limit: 8,
    windowSeconds: 60 * 60,
  });
  if (!retryAllowed) {
    return { ok: false, error: "not_eligible", message: RATE_LIMIT_MESSAGE };
  }

  const view = await regenerateMyVoiceForUser(user.id);
  return { ok: true, view };
}

export async function trackMyVoiceJourneyClickAction(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  trackMyVoiceEvent("my_voice_journey_clicked", { userId: user?.id });
}
