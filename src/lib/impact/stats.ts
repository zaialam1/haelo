import { createHash } from "node:crypto";
import { secretsMatch } from "@/lib/security/secrets";

export const IMPACT_PLANETS = ["express", "stand", "connect", "explore"] as const;
export type ImpactPlanet = (typeof IMPACT_PLANETS)[number];

export type ImpactStats = {
  visits: number;
  users: number;
  activeUsers: number;
  sessions: number;
  guestSessions: number;
  totalSessions: number;
  averageSessions: number;
  /** Running totals only, with no dates or daily counts. */
  growth: number[];
  planets: Record<ImpactPlanet, number>;
  updatedAt: string;
};

/** Reserved and disposable domains that only test signups use. */
const TEST_DOMAINS = ["*@example.com", "*@example.org", "*@example.net", "*@*.invalid", "*@*.test", "*@resend.dev"];

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

/** Fails closed when the configured token is missing or too short. */
export function hasImpactAccess(header: string | null, expected = process.env.HALO_IMPACT_TOKEN): boolean {
  const token = expected?.trim() ?? "";
  if (token.length < 32 || !header?.startsWith("Bearer ")) return false;
  return secretsMatch(digest(header.slice(7)), digest(token));
}

const list = (raw?: string) => (raw ?? "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);

/** Test accounts to leave out. Admin accounts are counted. */
export function impactExclusions(env: Record<string, string | undefined> = process.env): string[] {
  return [...new Set([...list(env.HALO_TEST_ACCOUNTS), ...TEST_DOMAINS])];
}

const count = (v: unknown) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error("bad impact stats");
  return n;
};

/** Visits recorded before Halo's own counter started. */
export function visitBaseline(raw = process.env.HALO_VISITS_BASELINE): number {
  const value = raw?.trim();
  return value && /^\d+$/.test(value) ? Number(value) : 0;
}

/** Copies only known numeric fields, so nothing else can reach a viewer. */
export function toImpactStats(raw: unknown, baseline = visitBaseline()): ImpactStats {
  const r = raw as Record<string, unknown>;
  const activeUsers = count(r.activeUsers);
  const sessions = count(r.sessions);
  const guestSessions = count(r.guestSessions ?? 0);
  const planets = (r.planets ?? {}) as Record<string, unknown>;
  return {
    visits: count(r.visits) + baseline,
    users: count(r.users),
    activeUsers,
    sessions,
    guestSessions,
    totalSessions: sessions + guestSessions,
    averageSessions: activeUsers ? Math.round((sessions / activeUsers) * 10) / 10 : 0,
    growth: (r.growth as Record<string, unknown>[]).map((g) => count(g.total)),
    planets: Object.fromEntries(IMPACT_PLANETS.map((p) => [p, count(planets[p] ?? 0)])) as Record<ImpactPlanet, number>,
    updatedAt: new Date(String(r.updatedAt)).toISOString(),
  };
}

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|python|scrapy/i;

/** Only real browsers posting from Halo's own pages. */
export function isCountableVisit(headers: Headers): boolean {
  const agent = headers.get("user-agent") ?? "";
  if (!agent || BOTS.test(agent)) return false;
  const site = headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  try {
    return new URL(headers.get("origin") ?? "").host === (headers.get("x-forwarded-host") ?? headers.get("host"));
  } catch {
    return false;
  }
}
