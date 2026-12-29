import { TransitionLink } from "@/components/transitions/TransitionLink";
import { OrbitCelestialMark } from "@/components/orbits/OrbitCelestialMark";
import { beginOrbitAction } from "@/lib/orbits/actions";
import { scenarioPlanetHref } from "@/lib/orbits/planetAssignment";
import {
  PLANET_COLOR,
  PLANET_LABEL,
  scenarioOverviewCtaLabel,
} from "@/lib/orbits/ui";
import type { OrbitDefinition, UserOrbitProgressRow } from "@/lib/orbits/types";
import { getVoicePlanetById } from "@/lib/home/voicePlanets";

export function OrbitDetail({
  orbit,
  progress,
  signedIn,
  completedQuestionKeys = [],
}: {
  orbit: OrbitDefinition;
  progress: UserOrbitProgressRow | null;
  signedIn: boolean;
  completedQuestionKeys?: readonly string[];
}) {
  const status = progress?.status ?? "not_started";
  const cta = scenarioOverviewCtaLabel(status);
  const loginHref = `/login?next=${encodeURIComponent(`/orbits/${orbit.orbitKey}`)}`;
  const planet = getVoicePlanetById(orbit.homePlanet);
  const planetHref = scenarioPlanetHref(orbit.orbitKey);
  const planetLabel = planet?.label ?? PLANET_LABEL[orbit.homePlanet];
  const accent = planet?.color ?? PLANET_COLOR[orbit.homePlanet];
  const completed = new Set(completedQuestionKeys);
  const questions = [...orbit.questions].sort(
    (a, b) => a.sequenceNumber - b.sequenceNumber,
  );
  const nextQuestion =
    status === "in_progress"
      ? questions.find((question) => !completed.has(question.questionKey))
      : undefined;
  const completedCount =
    status === "completed"
      ? 6
      : questions.filter((question) => completed.has(question.questionKey)).length;

  return (
    <article>
      <TransitionLink
        href={planetHref}
        variant="fade"
        className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        style={{ color: "var(--violet)" }}
      >
        <span aria-hidden="true">←</span>
        {planetLabel}
      </TransitionLink>

      <header className="mt-6 flex gap-5 sm:gap-6">
        <OrbitCelestialMark
          orbitKey={orbit.orbitKey}
          regionKey={orbit.regionKey}
          status={status}
          size="lg"
          accent={accent}
          className="mt-1"
        />
        <div className="min-w-0">
          <p
            className="text-[0.75rem] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--foreground-muted)" }}
          >
            Guided scenario · {planetLabel}
          </p>
          <h1
            className="mt-1.5 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight sm:text-5xl"
            style={{ color: "var(--foreground)" }}
          >
            {orbit.title}
          </h1>
          <p
            className="mt-2 max-w-2xl text-base leading-relaxed sm:text-[1.0625rem]"
            style={{ color: "var(--foreground-muted)" }}
          >
            {orbit.shortDescription}
          </p>
          {status === "not_started" ? (
            <p className="mt-2 text-[0.8125rem] font-medium" style={{ color: "var(--foreground)" }}>
              {questions.length} connected questions
            </p>
          ) : null}
          {status === "completed" ? (
            <p
              className="mt-2 text-[0.6875rem] font-medium uppercase tracking-[0.12em]"
              style={{
                color:
                  "color-mix(in srgb, var(--gold) 85%, var(--foreground-muted))",
              }}
            >
              Completed
            </p>
          ) : null}
          {status === "in_progress" ? (
            <p
              className="mt-2 text-[0.8125rem] font-medium"
              style={{ color: "var(--foreground)" }}
            >
              {completedCount} of 6 done
            </p>
          ) : null}
        </div>
      </header>

      <div
        className="mt-8 space-y-4 whitespace-pre-line text-[0.9375rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        {orbit.openingBody}
      </div>

      <section className="mt-10" aria-labelledby="scenario-questions-heading">
        <h2
          id="scenario-questions-heading"
          className="font-[family-name:var(--font-fraunces)] text-xl tracking-tight"
          style={{
            color: "var(--foreground)",
            fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 550',
          }}
        >
          Questions
        </h2>
        <ol className="mt-4 space-y-3">
          {questions.map((question) => {
            const isDone =
              status === "completed" || completed.has(question.questionKey);
            const isCurrent =
              Boolean(nextQuestion) &&
              nextQuestion?.questionKey === question.questionKey &&
              !isDone;
            const stateLabel = isDone ? "Done" : isCurrent ? "Up next" : "Not yet";
            return (
              <li
                key={question.questionKey}
                aria-label={`Question ${question.sequenceNumber}, ${stateLabel.toLowerCase()}: ${question.prompt}`}
                className="flex gap-3 rounded-3xl border px-4 py-3.5 sm:gap-3.5 sm:px-5"
                style={{
                  borderColor: isCurrent
                    ? `color-mix(in srgb, ${accent} 55%, transparent)`
                    : `color-mix(in srgb, ${accent} 28%, transparent)`,
                  background: isDone
                    ? `color-mix(in srgb, ${accent} 12%, var(--surface, var(--background)))`
                    : `color-mix(in srgb, ${accent} 7%, var(--surface, var(--background)))`,
                }}
              >
                <span
                  className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[0.75rem] font-semibold tabular-nums"
                  style={{
                    background: isDone
                      ? accent
                      : `color-mix(in srgb, ${accent} 18%, transparent)`,
                    color: isDone ? "var(--on-violet)" : "var(--foreground)",
                  }}
                  aria-hidden="true"
                >
                  {isDone ? "✓" : question.sequenceNumber}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className="text-[0.9375rem] leading-snug sm:text-base"
                    style={{ color: "var(--foreground)" }}
                  >
                    {question.prompt}
                  </p>
                  <p
                    className="mt-1.5 text-[0.75rem] font-medium"
                    style={{
                      color: isCurrent
                        ? "var(--foreground)"
                        : "var(--foreground-muted)",
                    }}
                  >
                    {stateLabel}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-8">
        {signedIn ? (
          <form action={beginOrbitAction}>
            <input type="hidden" name="orbitKey" value={orbit.orbitKey} />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center rounded-full px-6 py-3 text-[0.875rem] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{
                background: "var(--violet)",
                color: "var(--on-violet)",
              }}
            >
              {cta}
            </button>
          </form>
        ) : (
          <TransitionLink
            href={loginHref}
            variant="fade"
            className="inline-flex min-h-11 items-center rounded-full px-6 py-3 text-[0.875rem] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{
              background: "var(--violet)",
              color: "var(--on-violet)",
            }}
          >
            Log in to practice
          </TransitionLink>
        )}
      </div>
    </article>
  );
}
