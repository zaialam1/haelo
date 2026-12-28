import { createClient } from "@/lib/supabase/client";
import { runGamificationEventAction } from "@/lib/gamification/actions";
import type {
  AuthenticityChoice,
  SessionReflectionUpdate,
} from "@/lib/sessions/types";

async function requireUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Log in to update your session.");
  }
  return { supabase, user };
}

export async function updateSessionReflection(
  sessionId: string,
  update: SessionReflectionUpdate,
): Promise<void> {
  const { supabase, user } = await requireUser();

  const patch: Record<string, string | number | null> = {};
  if (update.feelingReflection !== undefined) {
    patch.feeling_reflection = update.feelingReflection;
  }
  if (update.soundedLikeYou !== undefined) {
    patch.sounded_like_you = update.soundedLikeYou;
  }
  if (update.userReflection !== undefined) {
    const trimmed = update.userReflection?.trim() || null;
    patch.user_reflection = trimmed;
  }
  if (update.comfortAfter !== undefined) {
    const value = update.comfortAfter;
    patch.comfort_after =
      typeof value === "number" && value >= 1 && value <= 5 ? value : null;
  }

  if (Object.keys(patch).length === 0) return;

  const { error } = await supabase
    .from("sessions")
    .update(patch)
    .eq("id", sessionId)
    .eq("user_id", user.id);

  if (error && /comfort_/i.test(error.message)) {
    delete patch.comfort_after;
    if (Object.keys(patch).length === 0) return;
    const retry = await supabase
      .from("sessions")
      .update(patch)
      .eq("id", sessionId)
      .eq("user_id", user.id);
    if (retry.error) {
      throw new Error(retry.error.message || "Could not save your reflection.");
    }
    return;
  }

  if (error) {
    throw new Error(error.message || "Could not save your reflection.");
  }
}

export async function updateAuthenticityChoice(
  sessionId: string,
  choice: AuthenticityChoice | null,
): Promise<void> {
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("sessions")
    .update({ authenticity_choice: choice })
    .eq("id", sessionId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message || "Could not save your choice.");
  }
}

/**
 * Mark a session completed so it appears as one Journey star.
 * Safe to call more than once.
 *
 * When the session is Orbit-sourced, advances user_orbit_progress.
 * Does NOT touch normal planet progression indexes.
 *
 * After completion, runs the centralized gamification event pipeline
 * (weekly goal, planet evolution moments, discoveries, milestones).
 */
export async function completeSession(sessionId: string): Promise<void> {
  const { supabase, user } = await requireUser();
  const completedAt = new Date().toISOString();

  const { data: session, error: fetchError } = await supabase
    .from("sessions")
    .select(
      "id, source, orbit_question_key, user_orbit_progress_id, status",
    )
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !session) {
    throw new Error(fetchError?.message || "Could not find this session.");
  }

  const wasAlreadyCompleted = session.status === "completed";

  if (!wasAlreadyCompleted) {
    const { error } = await supabase
      .from("sessions")
      .update({
        status: "completed",
        completed_at: completedAt,
      })
      .eq("id", sessionId)
      .eq("user_id", user.id);

    if (error) {
      throw new Error(error.message || "Could not finish this session.");
    }
  }

  let orbitJustCompleted = false;
  let orbitProgressId: string | null = null;

  if (
    session.source === "orbit" &&
    session.user_orbit_progress_id &&
    session.orbit_question_key
  ) {
    const orbitResult = await advanceOrbitProgressAfterQuestion({
      supabase,
      userId: user.id,
      progressId: session.user_orbit_progress_id,
      orbitQuestionKey: session.orbit_question_key,
    });
    orbitJustCompleted = orbitResult?.justCompleted ?? false;
    orbitProgressId = session.user_orbit_progress_id;
  }

  // Guests must not earn Stardust or account rewards.
  if (user.is_anonymous) {
    return;
  }

  // Gamification is idempotent — safe even if session was already completed.
  try {
    await runGamificationEventAction({
      type: "session_completed",
      sessionId,
    });
    if (orbitJustCompleted && orbitProgressId) {
      await runGamificationEventAction({
        type: "orbit_completed",
        orbitProgressId,
      });
    }
  } catch (e) {
    console.error("[gamification] post-complete hook failed:", e);
  }
}

async function advanceOrbitProgressAfterQuestion(opts: {
  supabase: ReturnType<typeof createClient>;
  userId: string;
  progressId: string;
  orbitQuestionKey: string;
}): Promise<{ justCompleted: boolean } | void> {
  const { getOrbitByKey, getOrbitQuestionByKey } = await import(
    "@/lib/orbits/catalog"
  );

  const question = getOrbitQuestionByKey(opts.orbitQuestionKey);
  if (!question) return;

  const { data: progress } = await opts.supabase
    .from("user_orbit_progress")
    .select("*")
    .eq("id", opts.progressId)
    .eq("user_id", opts.userId)
    .maybeSingle();

  if (!progress || progress.status === "completed") return;

  const orbit = getOrbitByKey(progress.orbit_key);
  if (!orbit) return;

  const { data: sessions } = await opts.supabase
    .from("sessions")
    .select("orbit_question_key")
    .eq("user_id", opts.userId)
    .eq("user_orbit_progress_id", opts.progressId)
    .eq("source", "orbit")
    .eq("status", "completed");

  const completedKeys = new Set(
    (sessions ?? [])
      .map((s) => s.orbit_question_key as string | null)
      .filter(Boolean),
  );
  completedKeys.add(opts.orbitQuestionKey);

  const allRequiredDone = orbit.questions.every((q) =>
    completedKeys.has(q.questionKey),
  );

  const nextIndex = Math.min(
    6,
    Math.max(question.sequenceNumber + 1, progress.current_question_index),
  );
  const now = new Date().toISOString();

  const { data: updated } = await opts.supabase
    .from("user_orbit_progress")
    .update({
      status: allRequiredDone ? "completed" : "in_progress",
      current_question_index: allRequiredDone ? 6 : nextIndex,
      last_activity_at: now,
      updated_at: now,
      completed_at: allRequiredDone ? now : null,
    })
    .eq("id", opts.progressId)
    .select("*")
    .single();

  if (allRequiredDone && updated && !updated.summative_analysis_id) {
    const { data: analysis } = await opts.supabase
      .from("orbit_summative_analyses")
      .insert({
        user_id: opts.userId,
        orbit_key: progress.orbit_key,
        user_orbit_progress_id: opts.progressId,
        status: "pending",
        analysis_json: null,
        practice_prompt: null,
        version: 1,
      })
      .select("id")
      .single();

    if (analysis) {
      await opts.supabase
        .from("user_orbit_progress")
        .update({
          summative_analysis_id: analysis.id,
          updated_at: now,
        })
        .eq("id", opts.progressId);
    }
  }

  return { justCompleted: Boolean(allRequiredDone) };
}
