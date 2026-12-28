"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { deleteAnalyticsPerson } from "@/lib/analytics/deletion";
import { removeUserAudioFolder } from "@/lib/storage/cleanup";

export async function deleteGuestDataAction(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      message: "Guest deletion isn’t configured yet.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.is_anonymous) {
    return { ok: false, message: "No guest practice data to delete." };
  }

  try {
    const admin = createAdminClient();
    const storage = await removeUserAudioFolder(admin, user.id);
    if (!storage.ok) {
      return {
        ok: false,
        message: "Could not delete guest recordings. Try again.",
      };
    }

    const analytics = await deleteAnalyticsPerson(user.id);
    if (analytics.attempted && !analytics.ok) {
      return {
        ok: false,
        message: analytics.message || "Could not delete analytics data.",
      };
    }

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      return {
        ok: false,
        message: error.message || "Could not delete guest data.",
      };
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Could not delete guest data.",
    };
  }

  await supabase.auth.signOut();
  return { ok: true };
}
