"use client";

import { HaloLogo } from "@/components/branding/HaloLogo";
import { ContextOrbit } from "@/components/landing/ContextOrbit";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { TransitionLink } from "@/components/transitions/TransitionLink";

function PrimaryCta({
  href,
  children,
  className = "",
  onClick,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <TransitionLink
      href={href}
      variant="fade"
      onClick={onClick}
      className={`inline-flex min-h-14 w-full max-w-sm items-center justify-center rounded-full bg-[var(--violet)] px-8 py-4 text-[1.0625rem] font-semibold tracking-tight text-[var(--on-violet)] shadow-[0_14px_36px_color-mix(in_srgb,var(--violet)_42%,transparent)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)] sm:min-h-[3.75rem] sm:text-[1.125rem] ${className}`}
    >
      {children}
    </TransitionLink>
  );
}

const PLANETS = [
  {
    name: "Connect",
    prompt:
      "Build social confidence by exploring how you start conversations, form relationships, and navigate everyday interactions.",
    accent: "var(--rose)",
    wash: "color-mix(in srgb, var(--rose) 22%, var(--gold) 12%, var(--background))",
  },
  {
    name: "Stand",
    prompt:
      "Develop the confidence to express your opinions, establish boundaries, and speak up for what matters to you.",
    accent: "var(--violet)",
    wash: "color-mix(in srgb, var(--violet) 14%, var(--background))",
  },
  {
    name: "Explore",
    prompt:
      "Build self-awareness by reflecting on your values, experiences, identity, and aspirations.",
    accent: "var(--violet)",
    wash: "color-mix(in srgb, var(--violet) 18%, var(--rose) 10%, var(--background))",
  },
  {
    name: "Express",
    prompt:
      "Become more comfortable communicating your thoughts, ideas, and emotions with clarity and confidence.",
    accent: "var(--rose)",
    wash: "color-mix(in srgb, var(--rose) 28%, var(--background))",
  },
] as const;

const HOW_IT_WORKS = [
  {
    title: "Practice",
    detail:
      "Explore meaningful questions and relatable real-life situations.",
    chip: "var(--violet)",
  },
  {
    title: "Express",
    detail:
      "Respond in your own words without the pressure of an audience.",
    chip: "var(--rose)",
  },
  {
    title: "Reflect",
    detail:
      "Receive personalized AI feedback that encourages deeper thinking and more confident self-expression.",
    chip: "var(--gold)",
  },
  {
    title: "Grow",
    detail:
      "Build confidence through consistent practice and reflection over time.",
    chip: "var(--violet)",
  },
] as const;

export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                "color-mix(in srgb, var(--lilac) 55%, var(--background))",
            }}
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:py-24">
            <div className="flex flex-col items-start">
              <HaloLogo href={null} size={40} label="Halo" priority />
              <h1
                className="mt-5 max-w-xl text-balance font-[family-name:var(--font-fraunces)] text-[2.35rem] leading-[1.12] text-[var(--foreground)] sm:text-[3.15rem]"
                style={{
                  fontVariationSettings:
                    '"opsz" 96, "SOFT" 55, "WONK" 1, "wght" 550',
                  letterSpacing: "-0.02em",
                }}
              >
                Build confidence for real life.
              </h1>
              <p
                className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed"
                style={{ color: "var(--foreground-muted)" }}
              >
                In an age of social media, constant comparison, and growing
                pressures on young people&apos;s mental health, Halo uses technology
                to help teens and young adults develop genuine confidence.
                Through guided self-expression, personalized AI feedback, and
                everyday practice, Halo creates a safe space to work on
                self-perception, and in turn, your ability to affect how others
                perceive you.
              </p>
              <div className="mt-9 flex w-full max-w-sm flex-col items-stretch gap-3">
                <PrimaryCta
                  href="/try"
                  onClick={() => {
                    void import("@/lib/analytics/track")
                      .then((m) =>
                        m.trackEvent("try_halo_clicked", {
                          placement: "hero",
                        }),
                      )
                      .catch(() => {});
                  }}
                >
                  Try Halo
                </PrimaryCta>
                <p
                  className="text-center text-sm leading-relaxed"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  Free to use. No audience, no grades, no feed, no rankings.
                </p>
              </div>
              <p className="mt-6 text-sm leading-relaxed text-[var(--foreground-muted)]">
                Want to save your sessions?{" "}
                <TransitionLink
                  href="/signup"
                  variant="fade"
                  className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                >
                  Create account
                </TransitionLink>
                {" · "}
                <TransitionLink
                  href="/login"
                  variant="fade"
                  className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                >
                  Log in
                </TransitionLink>
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[var(--foreground-muted)]">
                Using Halo with students or clients?{" "}
                <TransitionLink
                  href="/professional"
                  variant="fade"
                  className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                >
                  Professional access →
                </TransitionLink>
              </p>
            </div>

            <ContextOrbit />
          </div>
        </section>

        <section
          className="relative overflow-hidden border-t"
          style={{
            borderColor: "color-mix(in srgb, var(--rose) 40%, transparent)",
            background:
              "color-mix(in srgb, var(--rose) 12%, var(--background))",
          }}
          aria-labelledby="idea-heading"
        >
          <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
            <p
              className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
              style={{ color: "var(--violet)" }}
            >
              The challenge
            </p>
            <h2
              id="idea-heading"
              className="mt-3 font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight sm:text-[2.25rem]"
              style={{
                fontVariationSettings:
                  '"opsz" 72, "SOFT" 45, "WONK" 0, "wght" 550',
                letterSpacing: "-0.015em",
                color: "var(--violet)",
              }}
            >
              Confidence in an age of comparison
            </h2>
            <p
              className="mt-5 text-[1.0625rem] leading-relaxed"
              style={{ color: "var(--foreground)" }}
            >
              Growing up surrounded by curated lives, opinions, and expectations
              can make it difficult to feel confident in who you are. Halo
              creates space to explore your thoughts, express your ideas, and
              develop confidence on your own terms.
            </p>
          </div>
        </section>

        <section
          className="border-t"
          style={{
            borderColor: "color-mix(in srgb, var(--gold) 45%, transparent)",
            background:
              "color-mix(in srgb, var(--gold) 10%, var(--background))",
          }}
          aria-labelledby="do-heading"
        >
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <div className="max-w-3xl">
              <p
                className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
                style={{ color: "var(--violet)" }}
              >
                What you do
              </p>
              <h2
                id="do-heading"
                className="mt-3 font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight sm:text-[2.25rem]"
                style={{
                  fontVariationSettings:
                    '"opsz" 72, "SOFT" 45, "WONK" 0, "wght" 550',
                  letterSpacing: "-0.015em",
                }}
              >
                A new way to practice confidence
              </h2>
              <p
                className="mt-5 max-w-2xl text-[1.0625rem] leading-relaxed"
                style={{ color: "var(--foreground-muted)" }}
              >
                Confidence develops through experience. Halo combines
                psychology-informed exercises with personalized AI feedback to
                help you navigate everyday situations, reflect on what matters
                to you, and become more comfortable expressing yourself.
              </p>
            </div>

            <ul className="mt-10 grid gap-4 sm:grid-cols-2">
              {PLANETS.map((item) => (
                <li
                  key={item.name}
                  className="overflow-hidden rounded-3xl border-2"
                  style={{
                    backgroundColor: item.wash,
                    borderColor: `color-mix(in srgb, ${item.accent} 45%, transparent)`,
                    boxShadow: `0 12px 28px color-mix(in srgb, ${item.accent} 18%, transparent)`,
                  }}
                >
                  <div
                    className="h-2 w-full"
                    style={{ backgroundColor: item.accent }}
                    aria-hidden="true"
                  />
                  <div className="p-5">
                    <p
                      className="font-semibold"
                      style={{ color: "var(--foreground)" }}
                    >
                      {item.name}
                    </p>
                    <p
                      className="mt-2 text-sm leading-relaxed"
                      style={{ color: "var(--foreground-muted)" }}
                    >
                      {item.prompt}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          className="relative overflow-hidden border-t"
          style={{
            borderColor: "color-mix(in srgb, var(--violet) 35%, transparent)",
            background: "var(--lilac-soft)",
          }}
          aria-labelledby="see-heading"
        >
          <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
            <p
              className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
              style={{ color: "var(--violet)" }}
            >
              How Halo works
            </p>
            <h2
              id="see-heading"
              className="mt-3 font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight sm:text-[2.25rem]"
              style={{
                fontVariationSettings:
                  '"opsz" 72, "SOFT" 45, "WONK" 0, "wght" 550',
                letterSpacing: "-0.015em",
              }}
            >
              Practice, express, reflect, grow.
            </h2>

            <ul className="mt-10 flex flex-col gap-3">
              {HOW_IT_WORKS.map((row) => (
                <li
                  key={row.title}
                  className="flex gap-4 rounded-3xl border-2 p-5"
                  style={{
                    backgroundColor:
                      "color-mix(in srgb, var(--background) 70%, white)",
                    borderColor: `color-mix(in srgb, ${row.chip} 40%, transparent)`,
                  }}
                >
                  <span
                    className="mt-1 size-3 shrink-0 rounded-full"
                    style={{
                      backgroundColor: row.chip,
                      boxShadow: `0 0 0 6px color-mix(in srgb, ${row.chip} 28%, transparent)`,
                    }}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold" style={{ color: "var(--foreground)" }}>
                      {row.title}
                    </p>
                    <p
                      className="mt-1 text-sm leading-relaxed"
                      style={{ color: "var(--foreground-muted)" }}
                    >
                      {row.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <p
              className="mt-6 text-sm leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              Your recordings stay private. No feed, no leaderboard, no
              rankings.
            </p>
          </div>
        </section>

        <section
          id="explore"
          className="border-t"
          style={{
            borderColor: "transparent",
            background: "var(--violet)",
          }}
          aria-labelledby="cta-heading"
        >
          <div className="mx-auto max-w-3xl px-5 py-16 text-center sm:px-8 sm:py-20">
            <h2
              id="cta-heading"
              className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight text-white sm:text-[2.25rem]"
              style={{
                fontVariationSettings:
                  '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
                letterSpacing: "-0.015em",
              }}
            >
              Small moments. Meaningful growth.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-white/90">
              From starting a conversation to expressing an opinion or standing
              up for yourself, everyday moments are opportunities to build
              confidence. A few minutes of intentional practice can help you
              develop habits that extend beyond the app.
            </p>
            <p className="mx-auto mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-white/90">
              Halo is a space to experiment, reflect, and challenge yourself at
              your own pace. The focus is personal growth, not comparison or
              perfection.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <TransitionLink
                variant="fade"
                href="/try"
                onClick={() => {
                  void import("@/lib/analytics/track")
                    .then((m) =>
                      m.trackEvent("try_halo_clicked", {
                        placement: "closing",
                      }),
                    )
                    .catch(() => {});
                }}
                className="inline-flex min-h-14 w-full max-w-sm items-center justify-center rounded-full bg-[var(--gold)] px-8 py-4 text-[1.0625rem] font-semibold text-[var(--on-warm)] shadow-[0_14px_36px_rgba(0,0,0,0.22)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-[1.125rem]"
              >
                Try Halo
              </TransitionLink>
              <TransitionLink
                variant="fade"
                href="/signup"
                className="text-sm font-semibold text-white/90 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Or create an account
              </TransitionLink>
            </div>
            <p className="mt-6 text-sm text-white/85">
              A couple of minutes. No account needed.
            </p>
            <p className="mt-4 text-sm text-white/80">
              Using Halo with students or clients?{" "}
              <TransitionLink
                href="/professional"
                variant="fade"
                className="font-semibold text-white underline-offset-2 hover:underline"
              >
                Professional access →
              </TransitionLink>
            </p>
          </div>
        </section>
      </main>

      <footer
        className="border-t py-8"
        style={{
          borderColor: "color-mix(in srgb, var(--violet) 20%, transparent)",
          backgroundColor:
            "color-mix(in srgb, var(--rose) 12%, var(--background))",
        }}
      >
        <div
          className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-sm sm:flex-row sm:px-8"
          style={{ color: "var(--foreground-muted)" }}
        >
          <HaloLogo href="/" size="sm" label="Halo home" />
          <p>Build confidence for real life.</p>
          <nav className="flex flex-wrap items-center justify-center gap-4" aria-label="Footer">
            <TransitionLink
              href="/about"
              variant="fade"
              className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
            >
              About
            </TransitionLink>
            <TransitionLink
              href="/privacy"
              variant="fade"
              className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
            >
              Privacy
            </TransitionLink>
            <TransitionLink
              href="/terms"
              variant="fade"
              className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
            >
              Terms
            </TransitionLink>
          </nav>
        </div>
      </footer>
    </div>
  );
}
