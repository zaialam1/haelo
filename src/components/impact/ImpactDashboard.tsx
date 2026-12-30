"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HaloLogo } from "@/components/branding/HaloLogo";
import { EvolvedPlanet } from "@/components/planets/EvolvedPlanet";
import { VOICE_PLANETS } from "@/lib/home/voicePlanets";
import type { ImpactStats } from "@/lib/impact/stats";

const REFRESH_MS = 60_000;
const DISPLAY = { fontFamily: "var(--font-fraunces)", fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550' };
const CARD = "rounded-3xl border border-[var(--surface-border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)] sm:p-7";
const MUTED = "text-[var(--foreground-muted)]";
const num = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, word: string) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className={CARD} data-stat={label}>
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="mt-3 text-4xl leading-none tabular-nums text-[var(--violet)] sm:text-5xl" style={DISPLAY}>{value}</dd>
      <dd className={`mt-3 text-sm leading-snug ${MUTED}`}>{note}</dd>
    </div>
  );
}

function Panel({ title, note, children, className = "" }: { title: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`${CARD} min-w-0 ${className}`}>
      <h2 className="text-2xl" style={DISPLAY}>{title}</h2>
      {note ? <p className={`mt-1 text-sm ${MUTED}`}>{note}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Growth({ totals }: { totals: ImpactStats["growth"] }) {
  if (totals.length === 0) return <p className={`py-10 text-center ${MUTED}`}>Growth will show up here after the first signup.</p>;

  // Start from zero and keep a handful of points, so the line reads as one trend.
  const steps = Math.min(totals.length, 8);
  const points = [0, ...Array.from({ length: steps }, (_, i) => totals[Math.ceil(((i + 1) / steps) * totals.length) - 1]!)];
  const total = points[steps]!;
  const max = Math.max(1, total);
  const x = (i: number) => (i / steps) * 100;
  const y = (v: number) => 100 - (v / max) * 92;
  // Flat handles at each point keep the curve from overshooting.
  const line = points.reduce((d, v, i) => {
    if (!i) return `M0,${y(v)}`;
    const mid = (x(i - 1) + x(i)) / 2;
    return `${d} C${mid},${y(points[i - 1]!)} ${mid},${y(v)} ${x(i)},${y(v)}`;
  }, "");

  return (
    <div>
      <p className="text-sm font-semibold">{plural(total, "user")} total</p>
      <div className="mx-2 mt-4">
        <div className="relative h-52 border-b border-[var(--hairline)]" role="img" aria-label={`User growth over time, up to ${plural(total, "user")}`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="impact-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--violet)" stopOpacity="0.28" />
                <stop offset="1" stopColor="var(--rose)" stopOpacity="0.06" />
              </linearGradient>
            </defs>
            <path d={`${line} L100,100 L0,100 Z`} fill="url(#impact-fill)" />
            <path d={line} fill="none" stroke="var(--violet)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span
            aria-hidden="true"
            className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[var(--violet)] bg-[var(--gold)]"
            style={{ left: "100%", top: `${y(total)}%` }}
          />
        </div>
        <div className={`mt-3 flex justify-between text-xs ${MUTED}`} aria-hidden="true">
          <span>Start</span>
          <span>Now</span>
        </div>
      </div>
    </div>
  );
}

function Planets({ stats }: { stats: ImpactStats }) {
  const max = Math.max(1, ...Object.values(stats.planets));
  return (
    <ul className="space-y-5">
      {VOICE_PLANETS.map((p) => {
        const n = stats.planets[p.id];
        return (
          <li key={p.id} className="flex items-center gap-4" data-planet={p.id}>
            <span className="size-10 shrink-0" aria-hidden="true">
              <EvolvedPlanet planetId={p.id} level={1} gradientPrefix={`impact-${p.id}`} style={{ width: "100%", height: "100%" }} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-sm font-semibold">
                <span>{p.label}</span><span className="tabular-nums">{num(n)}</span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--violet-soft)]" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: p.id === "stand" ? "var(--violet)" : p.color }} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ImpactDashboard() {
  const [stats, setStats] = useState<ImpactStats | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "stale" | "denied">("loading");

  useEffect(() => {
    let timer: number | undefined;
    let controller: AbortController | undefined;
    const load = async () => {
      window.clearTimeout(timer);
      controller?.abort();
      const mine = (controller = new AbortController());
      // The key lives after the #, so browsers never send it in a URL.
      const key = window.location.hash.slice(1);
      if (!key) {
        setStats(null);
        setStatus("denied");
        return;
      }
      try {
        const res = await fetch("/api/impact", {
          headers: { Authorization: `Bearer ${key}` },
          cache: "no-store",
          credentials: "omit",
          signal: AbortSignal.any([mine.signal, AbortSignal.timeout(20_000)]),
        });
        if (res.status === 401) {
          setStats(null);
          setStatus("denied");
          return;
        }
        if (!res.ok) throw new Error("unavailable");
        setStats((await res.json()) as ImpactStats);
        setStatus("ok");
      } catch {
        if (mine.signal.aborted) return;
        setStatus("stale");
      }
      timer = window.setTimeout(load, REFRESH_MS);
    };
    void load();
    window.addEventListener("hashchange", load);
    return () => {
      window.clearTimeout(timer);
      controller?.abort();
      window.removeEventListener("hashchange", load);
    };
  }, []);

  const updated = stats ? new Date(stats.updatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";

  return (
    <main className="min-h-dvh flex-1" style={{ background: "linear-gradient(180deg, var(--lilac) 0, var(--background) 28rem)" }}>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <HaloLogo size="lg" href={null} label="Halo" priority />
            <h1 className="text-3xl sm:text-4xl" style={DISPLAY}>Halo impact</h1>
          </div>
          {stats ? (
            <p role="status" className={`flex items-center gap-2 text-sm ${MUTED}`}>
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: status === "ok" ? "var(--gold)" : "var(--rose)" }} />
              {status === "ok" ? `Updated ${updated}` : `Couldn’t refresh. Showing ${updated} and retrying.`}
            </p>
          ) : null}
        </header>

        {stats ? (
          <>
            <dl className={`${CARD} mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-3`} data-stat="Website visits" style={{ background: "color-mix(in srgb, var(--gold) 14%, var(--surface))" }}>
              <div>
                <dt className="text-sm font-semibold">Website visits</dt>
                <dd className={`mt-1 text-sm leading-snug ${MUTED}`}>Everyone who opened Halo, signed in or not</dd>
              </div>
              <dd className="text-4xl leading-none tabular-nums text-[var(--violet)] sm:text-5xl" style={DISPLAY}>{num(stats.visits)}</dd>
            </dl>
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-5 lg:grid-cols-4">
              <Stat label="Registered users" value={num(stats.users)} note="Confirmed accounts" />
              <Stat label="Active users" value={num(stats.activeUsers)} note="Finished at least one session" />
              <Stat label="Completed sessions" value={num(stats.sessions)} note="By registered users" />
              <Stat label="All sessions" value={num(stats.totalSessions)} note="Including guest recordings" />
            </dl>
            <div className="mt-5 grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
              <Panel title="User growth">
                <Growth totals={stats.growth} />
              </Panel>
              <Panel title="Sessions by planet">
                <Planets stats={stats} />
              </Panel>
            </div>
            <p className={`mt-6 text-sm leading-relaxed ${MUTED}`}>
              Visits are anonymous, so repeat visitors are counted each time they stop by. User totals exclude guests, test accounts, and deleted data. All sessions includes guest recordings, even after those recordings were removed. In guided scenarios, every question counts as a separate session.
            </p>
          </>
        ) : (
          <div className={`${CARD} mt-8`} role="status">
            {status === "denied" ? (
              <>
                <h2 className="text-2xl" style={DISPLAY}>This page is private</h2>
                <p className={`mt-2 ${MUTED}`}>Open the full link you were sent to see it.</p>
              </>
            ) : (
              <p className={MUTED}>{status === "stale" ? "Couldn’t load the numbers. Trying again in a minute." : "Loading…"}</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
