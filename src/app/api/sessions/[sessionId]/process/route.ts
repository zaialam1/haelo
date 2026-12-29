import { NextResponse } from "next/server";
import { GUEST_MAX_SESSIONS } from "@/lib/guest/config";
import { isMaintenanceMode } from "@/lib/maintenance";
import { toClientSafeErrorMessage } from "@/lib/openai";
import { processSessionAnalysis } from "@/lib/sessions/processAnalysis";
import { withSessionProcessLock } from "@/lib/sessions/processLock";
import { requireRecordingAllowed } from "@/lib/eligibility/server";
import { createClient } from "@/lib/supabase/server";
import { consumeRateLimit } from "@/lib/security/rateLimit";

export const maxDuration = 120;

type RouteContext = {
  params: Promise<{ sessionId: string }>;
};

/**
 * Starts (or re-runs) transcript + analysis processing for a session.
 * Idempotent enough for client fire-and-forget after save.
 */
export async function POST(_request: Request, context: RouteContext) {
  if (isMaintenanceMode()) {
    return NextResponse.json({ error: "maintenance" }, { status: 503 });
  }

  const { sessionId } = await context.params;

  if (!sessionId || typeof sessionId !== "string") {
    return NextResponse.json({ error: "Missing session id." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const processAllowed = await consumeRateLimit({
    bucket: "session_process",
    subject: user.id,
    limit: 30,
    windowSeconds: 60 * 60,
  });
  if (!processAllowed) {
    return NextResponse.json(
      { error: "Too many tries. Wait a bit and try again." },
      { status: 429 },
    );
  }

  const eligibility = await requireRecordingAllowed();
  if (!eligibility.ok) {
    return NextResponse.json({ error: eligibility.message }, { status: 403 });
  }

  // Defense in depth: anonymous guests cannot process beyond the soft cap.
  if (user.is_anonymous) {
    const { count } = await supabase
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if ((count ?? 0) > GUEST_MAX_SESSIONS) {
      return NextResponse.json(
        { error: "Guest practice limit reached." },
        { status: 429 },
      );
    }
  }

  try {
    const result = await withSessionProcessLock(sessionId, () =>
      processSessionAnalysis(sessionId, user.id),
    );
    if (result.analysisStatus !== "ready") {
      console.error(
        `[sessions/process] ${sessionId} analysis=${result.analysisStatus}: ${result.message}`,
      );
    } else {
      console.info(`[sessions/process] ${sessionId} analysis ready`);
    }
    return NextResponse.json(result);
  } catch (e) {
    const message = toClientSafeErrorMessage(
      e,
      "Could not process this session.",
    );
    console.error(`[sessions/process] ${sessionId} threw:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
