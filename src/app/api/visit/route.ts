import { isCountableVisit } from "@/lib/impact/stats";
import { createAdminClient } from "@/lib/supabase/admin";

// Short-lived, in-memory only, so no address is ever stored.
const recent = new Map<string, { start: number; n: number }>();

export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (!isCountableVisit(request.headers)) return done;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  let seen = recent.get(ip);
  if (!seen || now - seen.start > 60_000) {
    if (recent.size > 5000) recent.clear();
    seen = { start: now, n: 0 };
    recent.set(ip, seen);
  }
  // Generous enough for a classroom sharing one network.
  if (++seen.n > 30) return done;

  try {
    const { error } = await createAdminClient().rpc("record_site_visit");
    if (error) console.error("[visit] count failed:", error.message);
  } catch {
    console.error("[visit] count unavailable");
  }
  return done;
}
