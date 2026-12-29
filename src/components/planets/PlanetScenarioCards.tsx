import { TransitionLink } from "@/components/transitions/TransitionLink";
import { OrbitCelestialMark } from "@/components/orbits/OrbitCelestialMark";
import { getOrbitStatus, orbitCtaLabel, orbitProgressLabel } from "@/lib/orbits/ui";
import { scenarioPracticeHref } from "@/lib/orbits/planetAssignment";
import type { OrbitListItem } from "@/lib/orbits/types";
import type { VoicePlanet } from "@/lib/home/voicePlanets";

export function PlanetScenarioCards({
  planet,
  items,
}: {
  planet: VoicePlanet;
  items: OrbitListItem[];
}) {
  if (items.length === 0) return null;

  return (
    <section
      className="mt-12 sm:mt-14"
      aria-labelledby="planet-scenarios-heading"
    >
      <div data-tour="planet-scenarios-heading" className="w-fit scroll-mt-24">
      <h2
        id="planet-scenarios-heading"
        className="font-[family-name:var(--font-fraunces)] text-2xl tracking-tight sm:text-[1.75rem]"
        style={{
          color: "var(--foreground)",
          fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 550',
        }}
      >
        Guided scenarios
      </h2>
      <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
        Six connected questions about one real-life situation.
      </p>
      </div>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {items.map((item) => {
          const status = getOrbitStatus(item);
          const progressLabel = orbitProgressLabel(item);
          const href = scenarioPracticeHref(item.definition.orbitKey);

          return (
            <li key={item.definition.orbitKey}>
              <TransitionLink
                href={href}
                variant="fade"
                className="planet-scenario-card group flex h-full flex-col rounded-3xl border px-5 py-5 transition-[transform,box-shadow] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                style={{
                  borderColor: `color-mix(in srgb, ${planet.color} 38%, transparent)`,
                  background: `color-mix(in srgb, ${planet.color} 10%, var(--surface, var(--background)))`,
                  boxShadow: `0 10px 28px color-mix(in srgb, ${planet.color} 12%, transparent)`,
                }}
              >
                <div className="flex items-start gap-3.5">
                  <OrbitCelestialMark
                    orbitKey={item.definition.orbitKey}
                    regionKey={item.definition.regionKey}
                    status={status}
                    size="sm"
                    accent={planet.color}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className="mb-1.5 flex items-center gap-2 text-xs font-semibold"
                      style={{ color: "var(--foreground-muted)" }}
                    >
                      <span className="flex gap-0.5" aria-hidden="true">
                        {Array.from({ length: item.definition.questionCount }, (_, i) => (
                          <span key={i} className="size-1.5 rounded-full" style={{ background: planet.color }} />
                        ))}
                      </span>
                      {item.definition.questionCount} questions
                    </p>
                    <p
                      className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
                      style={{
                        color: "var(--foreground)",
                        fontVariationSettings:
                          '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 550',
                      }}
                    >
                      {item.definition.title}
                    </p>
                    <p
                      className="mt-1.5 text-sm leading-relaxed"
                      style={{ color: "var(--foreground-muted)" }}
                    >
                      {item.definition.shortDescription}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <span
                    className="text-[0.75rem] font-medium"
                    style={{ color: "var(--foreground-muted)" }}
                  >
                    {progressLabel ?? " "}
                  </span>
                  <span
                    className="text-sm font-semibold"
                    style={{ color: "var(--violet)" }}
                  >
                    {status === "not_started" ? "Start scenario" : orbitCtaLabel(status)}
                  </span>
                </div>
              </TransitionLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
