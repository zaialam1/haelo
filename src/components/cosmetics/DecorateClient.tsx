"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { useTransitionPush } from "@/components/transitions/useTransitionPush";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";
import { CosmeticsOrbDecorations } from "@/components/cosmetics/CosmeticsOrbDecorations";
import { CosmeticsPlanetOverlay } from "@/components/cosmetics/CosmeticsPlanetOverlay";
import { StardustChip } from "@/components/cosmetics/StardustChip";
import { EvolvedPlanet } from "@/components/planets/EvolvedPlanet";
import { trackEvent } from "@/lib/analytics";
import { decorateAction, removeCosmeticPlacementAction } from "@/lib/cosmetics/actions";
import { autoSlot, layoutUniverse, livePlacements, placeIn, placeName, placesFor, type Box } from "@/lib/cosmetics/autoLayout";
import { COSMETICS_CATALOG, getCosmeticByKey } from "@/lib/cosmetics/catalog";
import type { CosmeticDefinition, CosmeticsPlanetId, CosmeticsState, SlotAssignment } from "@/lib/cosmetics/types";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import type { PlanetEvolutionLevel } from "@/lib/planets/evolution";

type Levels = Record<VoicePlanetId, PlanetEvolutionLevel>;

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]";
const LINK = `min-h-11 text-sm font-medium text-[var(--violet)] underline-offset-2 hover:underline ${FOCUS}`;
const HEADING = { fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550' };
const TILE = "radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--violet) 20%, var(--surface)), color-mix(in srgb, var(--rose) 16%, var(--surface)))";
const PREVIEW_FRAME: Box = { x: -75, y: -45, w: 250, h: 190 };
const SORTED = [...COSMETICS_CATALOG].sort((a, b) => a.price - b.price);

function Price({ amount }: { amount: number }) {
  return (
    <span className="whitespace-nowrap font-semibold tabular-nums text-[var(--violet)]">
      <span aria-hidden="true">✦ </span>
      {amount}
      <span className="sr-only"> Stardust</span>
    </span>
  );
}

/** A scaled copy of the user's own Universe map. */
function SpacePreview({ rows, levels, focus }: { rows: SlotAssignment[]; levels: Levels; focus?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number; vw: number; vh: number } | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(() =>
      setBox({ w: node.clientWidth, h: node.clientHeight, vw: window.innerWidth, vh: window.innerHeight }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const map = useMemo(() => {
    if (!box) return null;
    const { vw, vh } = box;
    // Mirrors .universe-page and .universe-stage in celestial.css.
    const h = vw < 640 ? Math.max(vh, 708) - 318 : vw < 1024 ? Math.max(vh, 800) - 292 : Math.max(vh, 676) - 292;
    return { w: vw, h, scale: Math.min(box.w / vw, box.h / h), ...layoutUniverse(rows, vw, h, vw) };
  }, [box, rows]);

  return (
    <div ref={ref} className="absolute inset-2 flex items-center justify-center">
      {map ? (
        <div style={{ width: map.w * map.scale, height: map.h * map.scale }}>
          <div className="relative origin-top-left" style={{ width: map.w, height: map.h, transform: `scale(${map.scale})` }}>
            <span
              className="absolute rounded-full"
              style={{
                left: map.geometry.voice.x, top: map.geometry.voice.y, width: map.geometry.voice.w, height: map.geometry.voice.h,
                background: "radial-gradient(circle, var(--gold), color-mix(in srgb, var(--rose) 60%, transparent) 55%, transparent 72%)",
              }}
            />
            {map.geometry.planets.map((p) => (
              <div key={p.id}>
                <span className="absolute" style={{ left: p.body.x, top: p.body.y, width: p.orb, height: p.orb }}>
                  <EvolvedPlanet planetId={p.id as VoicePlanetId} level={levels[p.id as VoicePlanetId]} gradientPrefix={`mini-${p.id}`} className="relative z-[1]" style={{ width: "100%", height: "100%" }} />
                  <CosmeticsOrbDecorations assignments={rows.filter((r) => r.planet === p.id)} />
                </span>
                <span className="absolute text-center text-xs font-semibold uppercase tracking-[0.12em]" style={{ left: p.label.x - 20, top: p.label.y + 4, width: p.label.w + 40 }}>
                  {placeName(p.id)}
                </span>
              </div>
            ))}
            {map.placed.map((b) => (
              <span key={b.id} data-decoration={b.id} className="absolute" style={{ left: b.x, top: b.y, width: b.w, height: b.h, ...(b.id === focus ? { borderRadius: "50%", boxShadow: `0 0 0 ${2 / map.scale}px var(--violet), 0 0 ${10 / map.scale}px ${4 / map.scale}px var(--gold)` } : {}) }}>
                <CosmeticSprite visual={b.visual} size={b.w} />
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DecorateClient({ initialState, levels }: { initialState: CosmeticsState; levels: Levels }) {
  const push = useTransitionPush();
  const [state, setState] = useState(initialState);
  const [key, setKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [place, setPlace] = useState<CosmeticsPlanetId | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    trackEvent("decorate_opened", {});
  }, []);
  useEffect(() => {
    if (key) {
      window.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    }
  }, [key]);

  const owned = new Set(state.owned.map((o) => o.cosmeticKey));
  const placements = livePlacements(state.assignments);
  const where = (k: string) => placements.filter((a) => a.cosmeticKey === k);
  const item = key ? getCosmeticByKey(key) : null;

  function open(next: CosmeticDefinition, row?: SlotAssignment) {
    setSelected(row?.id ?? null);
    const options = placesFor(next.key);
    setMessage(null);
    setKey(next.key);
    setPlace(row?.planet ?? (options.length === 1 && autoSlot(state.assignments, options[0]!, next.key) ? options[0]! : null));
  }

  async function run(action: () => ReturnType<typeof decorateAction>, leave: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      if (result.ok && leave) {
        push("/home");
        return;
      }
      if (result.ok) {
        setState(result.state);
        setKey(null);
        setPlace(null);
      }
      setMessage(result.message ?? null);
    } catch {
      setMessage("Couldn’t save that. Try again.");
    }
    lock.current = false;
    setBusy(false);
  }

  const balance = <StardustChip balance={state.balance} href="" />;

  if (item) {
    const mine = owned.has(item.key);
    const current = placements.find((a) => a.id === selected);
    const options = placesFor(item.key);
    const short = mine ? 0 : Math.max(0, item.price - state.balance);
    const stays = current?.planet === place;
    const slot = place && !stays ? autoSlot(state.assignments, place, item.key) : null;
    const rows = slot && place
      ? [
          ...state.assignments.filter((a) => a.id !== current?.id),
          { id: "preview", userId: "", planet: place, slotKey: slot, cosmeticKey: item.key, updatedAt: "9999" },
        ]
      : state.assignments;

    return (
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <button type="button" className={LINK} disabled={busy} onClick={() => { setKey(null); setMessage(null); }}>
            ← All decorations
          </button>
          {balance}
        </div>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
          <h1 ref={heading} tabIndex={-1} className="font-[family-name:var(--font-fraunces)] text-2xl outline-none sm:text-3xl" style={HEADING}>
            {item.name}
          </h1>
          {mine ? <span className="text-sm font-semibold text-[var(--foreground-muted)]">Owned</span> : <Price amount={item.price} />}
        </div>
        <p className="mt-1 text-sm text-[var(--foreground-muted)]">{item.blurb}</p>

        <div
          role="img"
          aria-label={place ? `Preview of ${item.name} ${placeIn(place).toLowerCase()}` : item.name}
          className="relative mt-4 flex h-[min(34dvh,20rem)] min-h-48 items-center justify-center overflow-hidden rounded-3xl"
          style={{ background: "var(--universe-map)", border: "1px solid color-mix(in srgb, var(--violet) 18%, transparent)", containerType: "size" }}
        >
          {!place ? (
            <CosmeticSprite visual={item.visual} size={120} />
          ) : place === "universe" ? (
            <SpacePreview rows={rows} levels={levels} focus={stays ? current?.id : "preview"} />
          ) : (
            <div className="relative" style={{ width: "min(39cqw, 51cqh)", aspectRatio: "1" }}>
              <EvolvedPlanet planetId={place} level={levels[place]} variant="hero" gradientPrefix="preview" className="relative z-[1]" style={{ width: "100%", height: "100%" }} />
              <CosmeticsPlanetOverlay assignments={rows.filter((r) => r.planet === place)} frame={PREVIEW_FRAME} />
            </div>
          )}
        </div>

        <h2 id="where" className="mt-5 text-sm font-semibold">Where should it go?</h2>
        <div role="group" aria-labelledby="where" className="mt-2 flex flex-wrap gap-2">
          {options.map((o) => {
            const on = place === o;
            const full = current?.planet !== o && !autoSlot(state.assignments, o, item.key);
            return (
              <button
                key={o}
                type="button"
                aria-pressed={on}
                disabled={full || busy}
                onClick={() => { setPlace(o); setMessage(null); }}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold disabled:opacity-50 ${FOCUS}`}
                style={{
                  background: on ? "var(--violet)" : "color-mix(in srgb, var(--violet) 10%, var(--surface))",
                  color: on ? "var(--on-violet)" : "var(--foreground)",
                }}
              >
                {placeName(o)}{full ? " (full)" : ""}
              </button>
            );
          })}
        </div>

        <p role="status" className="mt-3 min-h-5 text-sm text-[var(--foreground-muted)]">
          {message ?? (short > 0 ? `You need ${short} more Stardust. Keep practicing to earn it.` : "")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!place || short > 0 || busy}
            onClick={() => place && void run(() => decorateAction({ cosmeticKey: item.key, planet: place, placementId: current?.id, buy: !mine }), true)}
            className={`inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-[var(--violet)] px-8 text-sm font-semibold text-[var(--on-violet)] hover:opacity-90 disabled:opacity-50 sm:flex-none ${FOCUS}`}
          >
            {busy ? "Saving…" : mine ? "Done" : "Buy & Decorate"}
          </button>
          {current ? (
            <button type="button" disabled={busy} onClick={() => void run(() => removeCosmeticPlacementAction(current.id), false)} className={`px-3 ${LINK}`}>
              Remove
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const items = [...SORTED.filter((i) => owned.has(i.key)), ...SORTED.filter((i) => !owned.has(i.key))];
  return (
    <div className="page-rise mx-auto w-full max-w-3xl">
      <TransitionLink href="/home" variant="fade" className={`inline-flex items-center ${LINK}`}>
        ← Back to Universe
      </TransitionLink>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl leading-tight sm:text-4xl" style={HEADING}>Decorate</h1>
        {balance}
      </div>
      <p role="status" className={message ? "mt-3 text-sm text-[var(--foreground-muted)]" : "sr-only"}>{message}</p>
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
        {items.map((i) => {
          const mine = owned.has(i.key);
          const copies = where(i.key);
          // Older accounts can hold several copies, so each gets its own card.
          return (copies.length ? copies : [undefined]).map((row, n) => {
          const twins = copies.filter((c) => c.planet === row?.planet);
          const at = row ? `${placeIn(row.planet)}${twins.length > 1 ? ` (${twins.indexOf(row) + 1} of ${twins.length})` : ""}` : "";
          return (
            <li key={row?.id ?? `${i.key}-${n}`}>
              <button
                type="button"
                data-item={i.key}
                data-placement={row?.id}
                data-owned={mine}
                onClick={() => open(i, row)}
                className={`store-card flex h-full w-full flex-col items-center gap-2 rounded-3xl p-3 text-center ${FOCUS}`}
                style={{
                  background: mine ? "color-mix(in srgb, var(--gold) 16%, var(--surface))" : "color-mix(in srgb, var(--surface) 80%, transparent)",
                  border: mine ? "1.5px solid color-mix(in srgb, var(--gold) 70%, var(--violet))" : "1px solid color-mix(in srgb, var(--violet) 16%, transparent)",
                }}
              >
                <span className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl" style={{ background: TILE }}>
                  <CosmeticSprite visual={i.visual} size={76} />
                </span>
                <span className="text-sm font-semibold leading-snug">{i.name}</span>
                <span className="mt-auto text-sm">
                  {mine ? (
                    <span className="block text-xs font-semibold">
                      <span className="inline-block rounded-full bg-[var(--gold)] px-2 py-0.5 text-[var(--on-warm)]">✓ Owned</span>
                      {at ? <span className="mt-1 block font-medium text-[var(--foreground-muted)]">{at}</span> : null}
                    </span>
                  ) : (
                    <Price amount={i.price} />
                  )}
                </span>
              </button>
            </li>
          );
          });
        })}
      </ul>
    </div>
  );
}
