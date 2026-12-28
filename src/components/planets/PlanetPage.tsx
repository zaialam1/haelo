import { HomeBottomNav } from "@/components/home/HomeBottomNav";
import { HomeNavWithRole } from "@/components/home/HomeNavWithRole";
import { IntroMoment } from "@/components/onboarding/IntroMoment";
import { LazyProductTour } from "@/components/onboarding/LazyProductTour";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { getVoicePlanetById } from "@/lib/home/voicePlanets";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import { getOnboardingSnapshot } from "@/lib/onboarding/data";
import { getVoicePlanetPageData } from "@/lib/planets/data";
import { hasSeenMilestone } from "@/lib/preferences/types";
import { createClient } from "@/lib/supabase/server";
import { PlanetHeroVisual } from "./PlanetHeroVisual";
import { PlanetScenarioCards } from "./PlanetScenarioCards";
import { RecommendedForYou } from "@/components/recommendations/RecommendedForYou";
import { loadPlanetSlotAssignments } from "@/lib/cosmetics/data";
import { buildPlanetScenarioList } from "@/lib/orbits/progress";
import { listRecipientActiveRecommendations } from "@/lib/recommendations";
import { getOrbitByKey } from "@/lib/orbits/catalog";

type PlanetPageProps = {
  planetId: VoicePlanetId;
};

function SectionLabel({ children }: { children: string }) {
  return (
    <p
      className="text-[0.6875rem] font-semibold tracking-[0.16em] uppercase"
      style={{ color: "var(--violet)" }}
    >
      {children}
    </p>
  );
}

export async function PlanetPage({ planetId }: PlanetPageProps) {
  const planet = getVoicePlanetById(planetId);
  if (!planet) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    { content, evolutionLevel, completedCount },
    onboarding,
    cosmetics,
    scenarios,
    recommendations,
  ] = await Promise.all([
    getVoicePlanetPageData(user?.id ?? null, planetId),
    user ? getOnboardingSnapshot(user.id) : Promise.resolve(null),
    loadPlanetSlotAssignments(user?.id ?? null, planetId),
    buildPlanetScenarioList({ userId: user?.id ?? null, planet: planetId }),
    user
      ? listRecipientActiveRecommendations(user.id)
      : Promise.resolve([]),
  ]);
  const planetRecommendations = recommendations.filter((rec) => {
    const orbit = getOrbitByKey(rec.orbitKey);
    return orbit?.homePlanet === planetId;
  });
  const hasGrowth = content.growth.length > 0;
  const hasSessions = content.recentSessions.length > 0;
  const showIntro = Boolean(
    onboarding &&
      !hasSeenMilestone(onboarding.preferences, "planet_discovered"),
  );

  const { planetEvolutionTeaser } = await import("@/lib/gamification/planetGrowth");
  const teaser = planetEvolutionTeaser(planetId, completedCount);

  return (
    <div
      className="planet-page relative min-h-dvh"
      data-atmosphere={content.atmosphere}
      style={{ background: "var(--planet-page-bg, var(--universe-map))" }}
    >
      <div
        className="universe-nebula-stars pointer-events-none absolute inset-0 opacity-70"
        aria-hidden="true"
      />
      <div
        className="planet-page-haze pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <HomeNavWithRole pinned  />

      <main className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-28 pt-16 sm:px-8 sm:pb-32 sm:pt-20 lg:px-10">
        <TransitionLink
          href="/home"
          variant="fade"
          className="mb-6 inline-flex w-fit items-center gap-1.5 rounded-full py-1.5 text-sm transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)] sm:mb-8"
          style={{ color: "var(--foreground-muted)" }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Back to Universe
        </TransitionLink>

        {showIntro ? (
          <IntroMoment
            milestone="planet_discovered"
            title="How planets work"
            body="Each planet is a different kind of practice. Read the question, then start a session to answer it out loud. It takes a few minutes."
          />
        ) : null}

        {/* Hero + practice — side by side on desktop */}
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 xl:gap-20">
          <header className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <PlanetHeroVisual
              planet={planet}
              level={evolutionLevel}
              cosmeticAssignments={cosmetics}
            />

            <h1
              className="mt-7 font-[family-name:var(--font-fraunces)] text-3xl tracking-tight sm:mt-8 sm:text-4xl lg:mt-9 lg:text-5xl"
              style={{
                color: "var(--foreground)",
                fontVariationSettings: '"opsz" 72, "SOFT" 45, "WONK" 0, "wght" 550',
              }}
            >
              {content.label}
            </h1>

            {teaser.hint && teaser.remainingToNext != null ? (
              <div
                className="mt-5 w-full max-w-[12rem] lg:max-w-[14rem]"
                aria-live="polite"
              >
                <div
                  className="flex items-baseline justify-between gap-3 text-[0.75rem] font-medium tabular-nums"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  <span>{teaser.hint}</span>
                </div>
                <div
                  className="mt-2 h-1.5 overflow-hidden rounded-full"
                  style={{
                    background:
                      "color-mix(in srgb, var(--violet) 16%, transparent)",
                  }}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuenow={teaser.experienceCount}
                  aria-valuemax={
                    teaser.experienceCount + (teaser.remainingToNext || 0)
                  }
                  aria-label={`${content.label} session progress`}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        (teaser.experienceCount /
                          Math.max(
                            1,
                            teaser.experienceCount + (teaser.remainingToNext || 0),
                          )) *
                          100,
                      )}%`,
                      background: "var(--violet)",
                    }}
                  />
                </div>
              </div>
            ) : null}
          </header>

          <section
            className="flex flex-col items-center text-center lg:items-start lg:text-left"
            aria-labelledby="try-this-heading"
          >
            <SectionLabel>Next question</SectionLabel>
            <h2 id="try-this-heading" className="sr-only">
              Next {content.label} question
            </h2>
            <p
              className="mt-4 max-w-lg font-[family-name:var(--font-fraunces)] text-xl leading-snug sm:text-2xl lg:text-[1.65rem]"
              style={{
                color: "var(--foreground)",
                fontVariationSettings: '"opsz" 72, "SOFT" 35, "WONK" 0, "wght" 500',
              }}
            >
              &ldquo;{content.tryThis}&rdquo;
            </p>

            <TransitionLink
              href={content.sessionHref}
              variant="fade"
              accent={planet.color}
              className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-8 py-3 text-sm font-semibold tracking-wide transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] sm:mt-9 sm:text-base"
              style={{
                background: "var(--violet)",
                color: "var(--on-violet)",
                boxShadow: `0 8px 28px color-mix(in srgb, var(--violet) 28%, transparent)`,
              }}
            >
              {content.sessionCta}
            </TransitionLink>
          </section>
        </div>

        {planetRecommendations.length > 0 ? (
          <div className="mt-10">
            <RecommendedForYou recommendations={planetRecommendations} />
          </div>
        ) : null}

        <PlanetScenarioCards planet={planet} items={scenarios} />

        <div
          className="mx-auto my-12 h-px w-24 sm:my-14 lg:mx-0 lg:w-32"
          style={{
            background: `linear-gradient(90deg, transparent, color-mix(in srgb, ${planet.color} 55%, transparent), transparent)`,
          }}
          aria-hidden="true"
        />

        {/* Growth + recent — two columns on desktop */}
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <section aria-labelledby="growth-heading">
            <SectionLabel>Recent feedback</SectionLabel>
            <h2 id="growth-heading" className="sr-only">
              Recent feedback from {content.label} sessions
            </h2>
            {hasGrowth ? (
              <ul className="mt-5 flex max-w-md flex-col gap-4 lg:max-w-none">
                {content.growth.map((observation) => (
                  <li
                    key={observation}
                    className="text-sm leading-relaxed sm:text-[0.9375rem]"
                    style={{ color: "var(--foreground-muted)" }}
                  >
                    {observation}
                  </li>
                ))}
              </ul>
            ) : (
              <p
                className="mt-5 max-w-md text-sm leading-relaxed sm:text-[0.9375rem] lg:max-w-none"
                style={{ color: "var(--foreground-muted)" }}
              >
                {content.growthEmpty}
              </p>
            )}
          </section>

          <section aria-labelledby="recent-heading">
            <SectionLabel>Recent sessions</SectionLabel>
            <h2 id="recent-heading" className="sr-only">
              Recent {content.label} sessions
            </h2>

            {hasSessions ? (
              <ul className="mt-5 w-full max-w-md lg:max-w-none">
                {content.recentSessions.map((session) => (
                  <li key={session.id}>
                    <TransitionLink
                      href={session.href}
                      variant="fade"
                      className="planet-session-row group flex items-baseline gap-4 rounded-xl px-3 py-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                    >
                      <time
                        className="shrink-0 text-xs font-medium tabular-nums tracking-wide"
                        style={{
                          color: "var(--foreground-muted)",
                          minWidth: "3.25rem",
                        }}
                      >
                        {session.dateLabel}
                      </time>
                      <span
                        className="text-left text-sm leading-snug transition-colors group-hover:text-[var(--violet)] sm:text-[0.9375rem]"
                        style={{ color: "var(--foreground)" }}
                      >
                        {session.title}
                      </span>
                    </TransitionLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p
                className="mt-5 max-w-md text-sm leading-relaxed sm:text-[0.9375rem] lg:max-w-none"
                style={{ color: "var(--foreground-muted)" }}
              >
                {content.recentEmpty}
              </p>
            )}

            <TransitionLink
              href={content.journeyHref}
              variant="fade"
              className="mt-6 inline-flex text-sm font-semibold transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{ color: "var(--violet)" }}
            >
              {content.journeyLabel}
            </TransitionLink>
          </section>
        </div>
      </main>

      <HomeBottomNav />
      <LazyProductTour />
    </div>
  );
}
