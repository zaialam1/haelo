"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function markNotificationReadAction(
  notificationId: string,
): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) return { ok: false };
  revalidatePath("/home");
  return { ok: true };
}

/**
 * Permanently delete the signed-in user's notifications, up to and including
 * the newest one they were looking at. Anything that arrived after the window
 * loaded has not been seen yet, so it stays.
 */
/** The first Stardust reward was shown on screen, so its reveal and notification stay closed. */
export async function markFirstStardustSeenAction(): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const now = new Date().toISOString();
  try {
    const admin = createAdminClient();
    await admin.from("user_gamification_reveals").update({ viewed_at: now })
      .eq("user_id", user.id).eq("reveal_key", "milestone:first_session").is("viewed_at", null);
    const { data: first } = await admin.from("user_milestones").select("id")
      .eq("user_id", user.id).eq("milestone_key", "first_session").maybeSingle();
    if (first) {
      await admin.from("notifications").update({ read_at: now })
        .eq("user_id", user.id).eq("type", "milestone_moment").eq("reference_id", first.id).is("read_at", null);
    }
  } catch (e) {
    console.error("[gamification] could not close the first reward:", e);
  }
}

export async function clearNotificationsAction(
  newestSeenAt: string,
): Promise<{ ok: boolean }> {
  if (typeof newestSeenAt !== "string" || Number.isNaN(Date.parse(newestSeenAt))) {
    return { ok: false };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("user_id", user.id)
    .lte("created_at", newestSeenAt);
  if (error) {
    console.warn("[notifications] clear:", error.message);
    return { ok: false };
  }

  // A delete blocked by row security reports success and removes nothing.
  const { count, error: countError } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .lte("created_at", newestSeenAt);
  if (countError || (count ?? 0) > 0) return { ok: false };

  revalidatePath("/home");
  return { ok: true };
}
