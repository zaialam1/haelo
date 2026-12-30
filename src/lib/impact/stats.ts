import { createHash } from "node:crypto";
import { secretsMatch } from "@/lib/security/secrets";

export const IMPACT_PLANETS = ["express", "stand", "connect", "explore"] as const;
export type ImpactPlanet = (typeof IMPACT_PLANETS)[number];

export type ImpactStats = {
  users: number;
  activeUsers: number;
  sessions: number;
  averageSessions: number;
  growth: { day: string; added: number; total: number }[];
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

/** Admin and test accounts to leave out. Null when no admins are configured. */
export function impactExclusions(env: Record<string, string | undefined> = process.env): string[] | null {
  const admins = [...list(env.HALO_ADMIN_EMAILS), ...list(env.HALO_OWNER_EMAIL)];
  if (admins.length === 0) return null;
  return [...new Set([...admins, ...list(env.HALO_TEST_ACCOUNTS), ...TEST_DOMAINS])];
}

const count = (v: unknown) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error("bad impact stats");
  return n;
};

/** Copies only known numeric fields, so nothing else can reach a viewer. */
export function toImpactStats(raw: unknown): ImpactStats {
  const r = raw as Record<string, unknown>;
  const activeUsers = count(r.activeUsers);
  const sessions = count(r.sessions);
  const planets = (r.planets ?? {}) as Record<string, unknown>;
  return {
    users: count(r.users),
    activeUsers,
    sessions,
    averageSessions: activeUsers ? Math.round((sessions / activeUsers) * 10) / 10 : 0,
    growth: (r.growth as Record<string, unknown>[]).map((g) => {
      const day = String(g.day);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("bad impact stats");
      return { day, added: count(g.added), total: count(g.total) };
    }),
    planets: Object.fromEntries(IMPACT_PLANETS.map((p) => [p, count(planets[p] ?? 0)])) as Record<ImpactPlanet, number>,
    updatedAt: new Date(String(r.updatedAt)).toISOString(),
  };
}
