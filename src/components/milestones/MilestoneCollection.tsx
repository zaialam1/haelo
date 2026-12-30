"use client";

import { useState, useSyncExternalStore } from "react";
import { MilestoneBadge, milestoneRim } from "@/components/milestones/MilestoneBadge";
import { MILESTONE_GROUPS, type CollectionItem } from "@/lib/gamification/collection";

const DISPLAY = { fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550' };
const MUTED = { color: "var(--foreground-muted)" };
const FILTERS = [["all", "All"], ["unlocked", "Unlocked"], ["locked", "Locked"]] as const;

const noop = () => () => {};

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-1.5 overflow-hidden rounded-full" style={{ background: "var(--surface-border)" }}>
      <div className="h-full rounded-full" style={{ width: `${(value / max) * 100}%`, background: "var(--violet)" }} />
    </div>
  );
}

function Card({ item }: { item: CollectionItem }) {
  const open = Boolean(item.unlockedAt);
  const rim = milestoneRim(item.key);
  // The viewer's own calendar day is only known in the browser.
  const local = useSyncExternalStore(noop, () => true, () => false);
  const date = item.unlockedAt && local
    ? new Date(item.unlockedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";
  return (
    <li
      data-milestone={item.key}
      data-unlocked={open}
      className="flex gap-4 rounded-3xl border p-4 sm:flex-col sm:items-center sm:p-6 sm:text-center"
      style={open
        ? { background: `linear-gradient(170deg, color-mix(in srgb, ${rim} 30%, var(--surface)), var(--surface) 65%)`, borderColor: `color-mix(in srgb, ${rim} 70%, var(--surface-border))`, boxShadow: "var(--shadow-soft)" }
        : { background: "color-mix(in srgb, var(--surface) 45%, transparent)", borderColor: "var(--surface-border)" }}
    >
      <MilestoneBadge id={item.key} locked={!open} className="size-20 sm:size-28" />
      <div className="flex min-w-0 flex-1 flex-col sm:w-full">
        <p className="flex items-center gap-1.5 text-xs font-semibold sm:justify-center" style={open ? { color: "var(--violet)" } : MUTED}>
          {open ? (
            <span aria-hidden="true">✦</span>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          )}
          {open ? `Unlocked ${date}`.trim() : "Locked"}
        </p>
        <h3 className="mt-1 font-[family-name:var(--font-fraunces)] text-lg leading-snug sm:text-xl" style={DISPLAY}>{item.title}</h3>
        <p className="mt-1 text-sm leading-relaxed" style={MUTED}>{item.description}</p>
        <div className="mt-auto pt-3">
          <div className="border-t pt-3" style={{ borderColor: "var(--hairline)" }}>
            <p className="text-xs leading-relaxed"><span className="font-semibold">How to unlock: </span>{item.requirement}</p>
            {item.progress ? (
              <div className="mt-2.5 space-y-1.5">
                <Bar value={item.progress.value} max={item.progress.target} label={item.progress.label} />
                <p className="text-xs tabular-nums" style={MUTED}>{item.progress.label}</p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

export function MilestoneCollection({ items }: { items: CollectionItem[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const unlocked = items.filter((i) => i.unlockedAt).length;
  const shown = items.filter((i) => filter === "all" || (filter === "unlocked") === Boolean(i.unlockedAt));
  const summary = `${unlocked} of ${items.length} unlocked`;

  return (
    <>
      <header className="mx-auto max-w-md text-center">
        <h1 className="font-[family-name:var(--font-fraunces)] text-4xl sm:text-5xl" style={DISPLAY}>Milestones</h1>
        <p className="mt-3 text-base font-semibold tabular-nums" style={{ color: "var(--violet)" }}>{summary}</p>
        <div className="mx-auto mt-3 max-w-60"><Bar value={unlocked} max={items.length} label={summary} /></div>
      </header>
      <div role="group" aria-label="Filter milestones" className="mt-6 flex justify-center gap-2">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className="min-h-11 rounded-full px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={filter === id ? { background: "var(--violet)", color: "var(--on-violet)" } : { background: "var(--violet-soft)", color: "var(--foreground)" }}
          >
            {label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="mt-12 text-center" style={MUTED}>{filter === "unlocked" ? "Nothing here yet. Your first session unlocks one." : "You’ve unlocked all of them."}</p>
      ) : null}
      {MILESTONE_GROUPS.map((g) => {
        const list = shown.filter((i) => i.group === g.id);
        if (!list.length) return null;
        return (
          <section key={g.id} className="mt-10" aria-labelledby={`g-${g.id}`}>
            <h2 id={`g-${g.id}`} className="font-[family-name:var(--font-fraunces)] text-2xl" style={DISPLAY}>{g.title}</h2>
            {g.note ? <p className="mt-1 text-sm" style={MUTED}>{g.note}</p> : null}
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {list.map((i) => <Card key={i.key} item={i} />)}
            </ul>
          </section>
        );
      })}
    </>
  );
}
