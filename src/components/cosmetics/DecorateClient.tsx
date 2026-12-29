"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { STAR_PATH } from "@/components/celestial/StreakSky";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";
import { StardustChip } from "@/components/cosmetics/StardustChip";
import { EvolvedPlanet } from "@/components/planets/EvolvedPlanet";
import { MyVoiceOrb } from "@/components/home/MyVoiceOrb";
import {
  moveCosmeticPlacementAction,
  placeCosmeticAction,
  removeCosmeticPlacementAction,
} from "@/lib/cosmetics/actions";
import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import {
  compatibleSlotsForPlanet,
  packUniverseDecorations,
  slotIsFull,
  stageSizeForWidth,
  universeAreas,
} from "@/lib/cosmetics/layout";
import type {
  CosmeticsPlanetId,
  CosmeticsSlotKey,
  CosmeticsState,
  SlotAssignment,
} from "@/lib/cosmetics/types";
import {
  PLANET_SLOT_KEYS,
  SLOT_CAPACITY,
  SLOT_LABELS,
  UNIVERSE_SLOT_KEYS,
} from "@/lib/cosmetics/types";
import { trackEvent } from "@/lib/analytics";
import { burstSparkles, centerOf } from "@/lib/motion/sparkle";
import { VOICE_PLANETS, getVoicePlanetById } from "@/lib/home/voicePlanets";

type DecorateClientProps = {
  initialState: CosmeticsState;
};

const PLANET_OPTIONS: Array<{
  id: CosmeticsPlanetId;
  label: string;
  color: string;
}> = [
  ...VOICE_PLANETS.map((p) => ({
    id: p.id as CosmeticsPlanetId,
    label: p.label,
    color: p.color,
  })),
  { id: "universe", label: "Outer Space", color: "#5B4B8A" },
];

const PLANET_HOTSPOTS: Record<
  string,
  { left: string; top: string; hint: string }
> = {
  sky: { left: "18%", top: "12%", hint: "Sky" },
  moon: { left: "78%", top: "16%", hint: "Moon" },
  ring: { left: "50%", top: "48%", hint: "Ring" },
  creature: { left: "82%", top: "62%", hint: "Friend" },
  ground: { left: "50%", top: "86%", hint: "Ground" },
};

export function DecorateClient({ initialState }: DecorateClientProps) {
  const [state, setState] = useState(initialState);
  const [planet, setPlanet] = useState<CosmeticsPlanetId>("express");
  const [activeSlot, setActiveSlot] = useState<CosmeticsSlotKey | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [previewSize, setPreviewSize] = useState({
    w: 360,
    h: 420,
    width: 390,
    windowH: 844,
  });
  const spots = useRef(new Map<CosmeticsSlotKey, HTMLElement>());
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    trackEvent("decorate_opened", {});
  }, []);

  useEffect(() => {
    const node = previewRef.current;
    if (!node) return;
    const update = () => {
      const rect = node.getBoundingClientRect();
      setPreviewSize({
        w: Math.max(1, rect.width),
        h: Math.max(1, rect.height),
        width: window.innerWidth,
        windowH: window.innerHeight,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [planet]);

  const slots =
    planet === "universe" ? UNIVERSE_SLOT_KEYS : PLANET_SLOT_KEYS;

  function choosePlanet(next: CosmeticsPlanetId) {
    if (next === planet) return;
    setPlanet(next);
    setActiveSlot(null);
    setMovingId(null);
    setMessage(null);
  }

  const onPlanet = useMemo(
    () => state.assignments.filter((a) => a.planet === planet && a.cosmeticKey),
    [state.assignments, planet],
  );

  const onActiveSlot = useMemo(
    () =>
      activeSlot
        ? onPlanet.filter((a) => a.slotKey === activeSlot)
        : [],
    [onPlanet, activeSlot],
  );

  const ownedForSlot = useMemo(() => {
    if (!activeSlot) return [];
    return state.owned
      .map((o) => getCosmeticByKey(o.cosmeticKey))
      .filter((item): item is NonNullable<typeof item> =>
        Boolean(item && item.slotTypes.includes(activeSlot)),
      );
  }, [state.owned, activeSlot]);

  const planetMeta =
    planet === "universe"
      ? { label: "Outer Space", color: "#5B4B8A" }
      : getVoicePlanetById(planet);

  const stageSize = stageSizeForWidth(previewSize.width);
  const areas = universeAreas(stageSize);
  const stageInset =
    previewSize.width < 640
      ? { top: 13.1 * 16, bottom: 6.75 * 16 }
      : { top: 12.25 * 16, bottom: 6 * 16 };
  const realStage = {
    w: previewSize.width,
    h: Math.max(280, previewSize.windowH - stageInset.top - stageInset.bottom),
  };
  const packedPreview =
    planet === "universe"
      ? packUniverseDecorations(
          onPlanet,
          stageSize,
          realStage.w,
          realStage.h,
          previewSize.width,
        )
      : [];
  const previewScale = previewSize.w / realStage.w;

  function countOnSlot(slot: CosmeticsSlotKey) {
    return onPlanet.filter((a) => a.slotKey === slot).length;
  }

  function addDecoration(cosmeticKey: string) {
    if (!activeSlot) return;
    if (slotIsFull(onPlanet, planet, activeSlot)) {
      setMessage(`${SLOT_LABELS[activeSlot]} is full. Remove something first.`);
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await placeCosmeticAction({
        planet,
        cosmeticKey,
        slotKey: activeSlot,
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setState(result.state);
      setMessage(result.message ?? "Added.");
      const spot = spots.current.get(activeSlot);
      if (spot) burstSparkles(centerOf(spot), { count: 10, reach: 48 });
    });
  }

  function removePlacement(assignment: SlotAssignment) {
    setMessage(null);
    startTransition(async () => {
      const result = await removeCosmeticPlacementAction(assignment.id);
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setState(result.state);
      setMovingId(null);
      setMessage(result.message ?? "Removed.");
    });
  }

  function movePlacement(assignment: SlotAssignment, slotKey: CosmeticsSlotKey) {
    setMessage(null);
    startTransition(async () => {
      const result = await moveCosmeticPlacementAction({
        assignmentId: assignment.id,
        slotKey,
      });
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      setState(result.state);
      setActiveSlot(slotKey);
      setMovingId(null);
      setMessage(result.message ?? "Moved.");
    });
  }

  const activeFull = activeSlot
    ? slotIsFull(onPlanet, planet, activeSlot)
    : false;

  return (
    <div className="page-rise mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <TransitionLink
            href="/home"
            variant="fade"
            className="text-sm font-medium text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            ← Back to Universe
          </TransitionLink>
          <p
            className="mt-3 text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
            style={{ color: "var(--violet)" }}
          >
            Decorate
          </p>
          <h1
            className="mt-2 font-[family-name:var(--font-fraunces)] text-3xl leading-tight sm:text-4xl"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            }}
          >
            Dress up your Universe
          </h1>
          <p
            className="mt-3 max-w-xl text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            Tap a spot, then add a decoration. Each spot holds a few, spaced so
            everything stays visible.
          </p>
        </div>
        <StardustChip balance={state.balance} />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold">1. Which world?</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PLANET_OPTIONS.map((option) => {
            const selected = planet === option.id;
            const count = state.assignments.filter(
              (a) => a.planet === option.id && a.cosmeticKey,
            ).length;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => choosePlanet(option.id)}
                className="flex flex-col items-center gap-2 rounded-2xl px-3 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                style={{
                  background: selected
                    ? "color-mix(in srgb, var(--violet) 14%, var(--surface))"
                    : "color-mix(in srgb, var(--surface) 70%, transparent)",
                  border: selected
                    ? "2px solid var(--violet)"
                    : "1px solid color-mix(in srgb, var(--violet) 12%, transparent)",
                }}
              >
                {option.id === "universe" ? (
                  <svg
                    viewBox="-22 -22 44 44"
                    className="size-11"
                    fill="var(--gold)"
                    aria-hidden="true"
                  >
                    <path
                      d="M-13 7 L-1 -8 L13 3"
                      fill="none"
                      stroke="var(--violet)"
                      strokeOpacity="0.45"
                      strokeLinecap="round"
                    />
                    <path d={STAR_PATH} transform="translate(-13 7) scale(0.6)" />
                    <path d={STAR_PATH} transform="translate(-1 -8) scale(0.95)" />
                    <path d={STAR_PATH} transform="translate(13 3) scale(0.7)" />
                  </svg>
                ) : (
                  <EvolvedPlanet
                    planetId={option.id}
                    level={1}
                    variant="gallery"
                    gradientPrefix={`pick-${option.id}`}
                    className="size-11"
                  />
                )}
                {option.label}
                {count > 0 ? (
                  <span
                    className="text-[0.6875rem] font-medium"
                    style={{ color: "var(--foreground-muted)" }}
                  >
                    {count} placed
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-semibold">
          2. Tap a spot on {planetMeta?.label ?? "this world"}
        </h2>
        <p className="mt-1 text-sm" style={{ color: "var(--foreground-muted)" }}>
          Open sky stays clear of planets, names, and My Voice. A number means
          how many are already there. Full spots say so.
        </p>

        <div
          ref={previewRef}
          className={
            planet === "universe"
              ? "relative mx-auto mt-5 max-h-[68dvh] w-full max-w-md overflow-hidden rounded-[2rem]"
              : "relative mx-auto mt-5 aspect-square w-full max-w-sm rounded-[2rem]"
          }
          style={{
            background:
              "radial-gradient(ellipse 80% 70% at 75% 85%, color-mix(in srgb, var(--rose) 26%, transparent), transparent 70%), radial-gradient(ellipse 80% 70% at 20% 15%, color-mix(in srgb, var(--violet) 22%, transparent), transparent 70%), var(--lilac-soft, var(--surface))",
            border:
              "1px solid color-mix(in srgb, var(--violet) 16%, transparent)",
            aspectRatio:
              planet === "universe"
                ? `${realStage.w} / ${realStage.h}`
                : undefined,
          }}
        >
          {planet === "universe" ? (
            <>
              {VOICE_PLANETS.map((voicePlanet) => {
                const phone = stageSize === "phone";
                return (
                  <div
                    key={voicePlanet.id}
                    className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                    style={{
                      left: `${phone ? voicePlanet.mobileX : voicePlanet.x}%`,
                      top: `${phone ? voicePlanet.mobileY : voicePlanet.y}%`,
                    }}
                  >
                    <EvolvedPlanet
                      planetId={voicePlanet.id}
                      level={1}
                      variant="gallery"
                      gradientPrefix={`mini-${voicePlanet.id}`}
                      className="size-10 sm:size-12"
                    />
                    <span
                      className="mt-0.5 text-[0.5625rem] font-semibold uppercase tracking-[0.08em]"
                      style={{ color: "var(--foreground)" }}
                    >
                      {voicePlanet.label}
                    </span>
                  </div>
                );
              })}
              <div className="pointer-events-none absolute top-1/2 left-1/2 z-[2] -translate-x-1/2 -translate-y-1/2 scale-[0.42] sm:scale-50">
                <MyVoiceOrb nested />
              </div>
              {packedPreview.map((item) => (
                <span
                  key={item.assignmentId}
                  className="pointer-events-none absolute z-[1] -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${item.left}%`, top: `${item.top}%` }}
                >
                  <CosmeticSprite
                    visual={item.visual}
                    size={Math.max(18, item.size * previewScale)}
                  />
                </span>
              ))}
              {areas.map((area) => {
                const count = countOnSlot(area.slot);
                const full = count >= SLOT_CAPACITY[area.slot];
                const selected = activeSlot === area.slot;
                return (
                  <button
                    key={area.slot}
                    ref={(el) => {
                      if (el) spots.current.set(area.slot, el);
                      else spots.current.delete(area.slot);
                    }}
                    type="button"
                    onClick={() => {
                      if (movingId) {
                        const assignment = onPlanet.find((row) => row.id === movingId);
                        if (assignment) movePlacement(assignment, area.slot);
                        return;
                      }
                      setActiveSlot(area.slot);
                    }}
                    className="absolute z-[3] rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"
                    style={{
                      left: `${area.box.x}%`,
                      top: `${area.box.y}%`,
                      width: `${area.box.w}%`,
                      height: `${area.box.h}%`,
                      border: selected
                        ? "2px solid var(--gold)"
                        : full
                          ? "1.5px solid color-mix(in srgb, var(--rose) 70%, transparent)"
                          : "1.5px dashed color-mix(in srgb, var(--violet) 40%, transparent)",
                      background: selected
                        ? "color-mix(in srgb, var(--gold) 16%, transparent)"
                        : "color-mix(in srgb, var(--surface) 28%, transparent)",
                    }}
                    aria-label={`${SLOT_LABELS[area.slot]}${full ? ", full" : count ? `, ${count} placed` : " (empty)"}`}
                    aria-pressed={selected}
                  >
                    <span
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-1.5 py-0.5 text-[0.5625rem] font-semibold"
                      style={{
                        background:
                          "color-mix(in srgb, var(--surface) 82%, transparent)",
                        color: "var(--foreground)",
                      }}
                    >
                      {full ? "Full" : count > 0 ? `${area.label} · ${count}` : area.label}
                    </span>
                  </button>
                );
              })}
            </>
          ) : (
            <>
              <div
                className="absolute left-1/2 top-1/2 size-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full"
                aria-hidden="true"
              >
                <EvolvedPlanet
                  planetId={planet}
                  level={1}
                  variant="gallery"
                  gradientPrefix={`decorate-${planet}`}
                  style={{ width: "100%", height: "100%" }}
                />
              </div>
              {slots.map((slot) => {
                const count = countOnSlot(slot);
                const pos = PLANET_HOTSPOTS[slot];
                if (!pos) return null;
                const selected = activeSlot === slot;
                const full = count >= SLOT_CAPACITY[slot];
                const preview = onPlanet.find((a) => a.slotKey === slot);
                const previewItem = preview?.cosmeticKey
                  ? getCosmeticByKey(preview.cosmeticKey)
                  : null;

                return (
                  <button
                    key={slot}
                    ref={(el) => {
                      if (el) spots.current.set(slot, el);
                      else spots.current.delete(slot);
                    }}
                    type="button"
                    onClick={() => {
                      if (movingId) {
                        const assignment = onPlanet.find((row) => row.id === movingId);
                        if (assignment) movePlacement(assignment, slot);
                        return;
                      }
                      setActiveSlot(slot);
                    }}
                    className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)]"
                    style={{ left: pos.left, top: pos.top }}
                    aria-label={`${SLOT_LABELS[slot]}${full ? ", full" : count ? `, ${count} placed` : " (empty)"}`}
                    aria-pressed={selected}
                  >
                    <span
                      className="relative flex size-14 items-center justify-center rounded-full transition-transform"
                      style={{
                        background: previewItem
                          ? "color-mix(in srgb, var(--surface) 85%, transparent)"
                          : "color-mix(in srgb, var(--surface) 45%, transparent)",
                        border: selected
                          ? "2px solid var(--gold)"
                          : full
                            ? "2px solid color-mix(in srgb, var(--rose) 70%, transparent)"
                            : count > 0
                              ? "2px solid color-mix(in srgb, var(--violet) 40%, transparent)"
                              : "2px dashed color-mix(in srgb, var(--foreground) 35%, transparent)",
                        transform: selected ? "scale(1.08)" : undefined,
                      }}
                    >
                      {previewItem ? (
                        <CosmeticSprite visual={previewItem.visual} size={46} />
                      ) : (
                        <span
                          className="text-lg font-light"
                          style={{ color: "var(--foreground-muted)" }}
                        >
                          +
                        </span>
                      )}
                      {count > 0 ? (
                        <span
                          className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full text-[0.625rem] font-bold"
                          style={{
                            background: full ? "var(--rose)" : "var(--gold)",
                            color: "var(--on-warm)",
                          }}
                        >
                          {count}
                        </span>
                      ) : null}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold"
                      style={{
                        background:
                          "color-mix(in srgb, var(--surface) 80%, transparent)",
                        color: "var(--foreground)",
                      }}
                    >
                      {full ? "Full" : pos.hint}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>
        {movingId ? (
          <p className="mt-3 text-sm font-medium" style={{ color: "var(--violet)" }}>
            Tap a new spot to move this decoration.
          </p>
        ) : null}
      </section>

      <section
        className="mt-10 rounded-[1.75rem] p-5"
        style={{
          background: "color-mix(in srgb, var(--surface) 82%, transparent)",
          border: "1px solid color-mix(in srgb, var(--violet) 12%, transparent)",
        }}
      >
        {!activeSlot ? (
          <p
            className="text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            Tap any spot above to choose where decorations go.
          </p>
        ) : (
          <>
            <h2 className="text-sm font-semibold">
              3. Add to {SLOT_LABELS[activeSlot].toLowerCase()}
            </h2>
            <p
              className="mt-1 text-sm"
              style={{ color: "var(--foreground-muted)" }}
            >
              {activeFull
                ? `${SLOT_LABELS[activeSlot]} is full. Remove or move something to make room.`
                : `This spot holds ${SLOT_CAPACITY[activeSlot]}. Items space themselves so they do not overlap.`}
            </p>

            {onActiveSlot.length > 0 ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {onActiveSlot.map((assignment) => {
                  const item = getCosmeticByKey(assignment.cosmeticKey!);
                  if (!item) return null;
                  const moveTargets = compatibleSlotsForPlanet(
                    planet,
                    item.key,
                  ).filter((slot) => slot !== assignment.slotKey);
                  return (
                    <li
                      key={assignment.id}
                      className="inline-flex flex-wrap items-center gap-2 rounded-2xl py-1 pl-1 pr-2"
                      style={{
                        background:
                          "color-mix(in srgb, var(--gold) 18%, var(--surface))",
                        border:
                          "1px solid color-mix(in srgb, var(--gold) 40%, transparent)",
                      }}
                    >
                      <CosmeticSprite visual={item.visual} size={36} />
                      <span className="text-sm font-semibold">{item.name}</span>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          setMovingId((current) =>
                            current === assignment.id ? null : assignment.id,
                          )
                        }
                        className="rounded-full px-2 py-0.5 text-[0.75rem] font-semibold disabled:opacity-60"
                        style={{
                          background:
                            "color-mix(in srgb, var(--gold) 28%, transparent)",
                        }}
                      >
                        {movingId === assignment.id ? "Cancel move" : "Move"}
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => removePlacement(assignment)}
                        className="rounded-full px-2 py-0.5 text-[0.75rem] font-semibold disabled:opacity-60"
                        style={{
                          background:
                            "color-mix(in srgb, var(--violet) 12%, transparent)",
                        }}
                      >
                        Remove
                      </button>
                      {movingId === assignment.id
                        ? moveTargets.map((slot) => (
                            <button
                              key={slot}
                              type="button"
                              disabled={pending}
                              onClick={() => movePlacement(assignment, slot)}
                              className="rounded-full px-2 py-0.5 text-[0.75rem] font-semibold disabled:opacity-60"
                              style={{
                                background:
                                  "color-mix(in srgb, var(--violet) 12%, transparent)",
                              }}
                            >
                              To {SLOT_LABELS[slot]}
                              {slotIsFull(onPlanet, planet, slot) ? " (full)" : ""}
                            </button>
                          ))
                        : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}

            {ownedForSlot.length === 0 ? (
              <p
                className="mt-5 text-sm leading-relaxed"
                style={{ color: "var(--foreground-muted)" }}
              >
                Nothing owned for this spot.{" "}
                <TransitionLink
                  href="/store"
                  variant="fade"
                  className="font-semibold underline-offset-2 hover:underline"
                  style={{ color: "var(--violet)" }}
                >
                  Browse the store
                </TransitionLink>
                .
              </p>
            ) : (
              <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ownedForSlot.map((item) => {
                  const placedHere = onActiveSlot.filter(
                    (a) => a.cosmeticKey === item.key,
                  ).length;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        disabled={pending || activeFull}
                        onClick={() => addDecoration(item.key)}
                        className="flex w-full flex-col items-center gap-2 rounded-2xl p-3 text-center transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                        style={{
                          background:
                            "color-mix(in srgb, var(--background) 70%, transparent)",
                          border:
                            "1px solid color-mix(in srgb, var(--violet) 12%, transparent)",
                        }}
                      >
                        <CosmeticSprite visual={item.visual} size={76} />
                        <span className="text-sm font-semibold leading-tight">
                          {item.name}
                        </span>
                        <span
                          className="text-[0.75rem] font-medium"
                          style={{ color: "var(--violet)" }}
                        >
                          {activeFull
                            ? "Spot is full"
                            : placedHere > 0
                              ? `Add another · ${placedHere} here`
                              : "Add here"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {message ? (
          <p
            className="mt-4 text-sm font-medium"
            style={{ color: "var(--violet)" }}
            role="status"
          >
            {message}
          </p>
        ) : null}
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <TransitionLink
          href="/store"
          variant="fade"
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)]"
        >
          Open store
        </TransitionLink>
        <TransitionLink
          href="/home"
          variant="fade"
          className="inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 text-sm font-semibold"
          style={{
            background: "color-mix(in srgb, var(--violet) 12%, transparent)",
          }}
        >
          See it on Universe
        </TransitionLink>
      </div>
    </div>
  );
}
