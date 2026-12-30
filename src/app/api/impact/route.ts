import { NextResponse } from "next/server";
import { hasImpactAccess, impactExclusions, toImpactStats, type ImpactStats } from "@/lib/impact/stats";
import { createAdminClient } from "@/lib/supabase/admin";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

// Many open tabs share one query.
let cached: { at: number; stats: ImpactStats } | null = null;

export async function GET(request: Request) {
  if (!hasImpactAccess(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });
  }
  try {
    if (!cached || Date.now() - cached.at > 15_000) {
      const db = createAdminClient();
      const [usage, visits] = await Promise.all([
        db.rpc("impact_stats", { p_exclude: impactExclusions() }),
        db.rpc("site_visit_stats"),
      ]);
      const error = usage.error ?? visits.error;
      if (error) throw new Error(error.message);
      cached = { at: Date.now(), stats: toImpactStats({ ...usage.data, ...visits.data }) };
    }
    return NextResponse.json(cached.stats, { headers });
  } catch (e) {
    console.error("[impact] stats failed:", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers });
  }
}
