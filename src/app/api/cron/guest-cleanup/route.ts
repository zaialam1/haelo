import { NextResponse } from "next/server";
import { GUEST_RETENTION_HOURS } from "@/lib/guest/config";
import { isMaintenanceMode } from "@/lib/maintenance";
import { bearerMatchesSecret } from "@/lib/security/secrets";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteAnalyticsPerson } from "@/lib/analytics/deletion";
import { removeUserAudioFolder } from "@/lib/storage/cleanup";

/**
 * Purge anonymous guest accounts older than GUEST_RETENTION_HOURS.
 * Storage cleanup must succeed before the auth user is deleted.
 *
 * Secure with: Authorization: Bearer <CRON_SECRET>
 */
async function runCleanup(request: Request) {
  if (isMaintenanceMode()) {
    return NextResponse.json(
      { ok: false, error: "maintenance" },
      { status: 503 },
    );
  }

  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "cron_not_configured" },
      { status: 503 },
    );
  }

  if (!bearerMatchesSecret(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { ok: false, error: "supabase_service_not_configured" },
      { status: 503 },
    );
  }

  const cutoff = Date.now() - GUEST_RETENTION_HOURS * 60 * 60 * 1000;
  let deleted = 0;
  let scanned = 0;
  let failed = 0;
  let page = 1;
  const perPage = 100;

  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) {
      return NextResponse.json(
        { ok: false, error: "cleanup_failed", deleted, scanned, failed },
        { status: 500 },
      );
    }

    const users = data.users ?? [];
    if (users.length === 0) break;
    scanned += users.length;

    for (const user of users) {
      if (!user.is_anonymous) continue;
      const created = user.created_at ? Date.parse(user.created_at) : NaN;
      if (!Number.isFinite(created) || created > cutoff) continue;

      const storage = await removeUserAudioFolder(admin, user.id);
      if (!storage.ok) {
        failed += 1;
        console.error("[guest-cleanup] audio cleanup failed:", user.id, storage.message);
        continue;
      }

      const analytics = await deleteAnalyticsPerson(user.id);
      if (analytics.attempted && !analytics.ok) {
        failed += 1;
        console.error("[guest-cleanup] analytics cleanup failed:", user.id);
        continue;
      }

      const { error: delError } = await admin.auth.admin.deleteUser(user.id);
      if (delError) {
        failed += 1;
        console.error("[guest-cleanup] delete failed:", user.id, delError.message);
        continue;
      }
      deleted += 1;
    }

    if (users.length < perPage) break;
    page += 1;
    if (page > 20) break;
  }

  return NextResponse.json({
    ok: failed === 0,
    deleted,
    scanned,
    failed,
    retentionHours: GUEST_RETENTION_HOURS,
  });
}

export async function GET(request: Request) {
  return runCleanup(request);
}

export async function POST(request: Request) {
  return runCleanup(request);
}
