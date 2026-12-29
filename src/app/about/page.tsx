import type { Metadata } from "next";
import { HaloLogo } from "@/components/branding/HaloLogo";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { TransitionLink } from "@/components/transitions/TransitionLink";

export const metadata: Metadata = {
  title: "About Halo | Build Confidence for Real Life",
  description:
    "Halo helps teens and young adults develop confidence and self-expression through psychology-informed practice and AI-powered feedback.",
};

export default function AboutPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
          <p
            className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
            style={{ color: "var(--violet)" }}
          >
            About Halo
          </p>
          <h1
            className="mt-3 text-balance font-[family-name:var(--font-fraunces)] text-[2.15rem] leading-tight sm:text-[2.6rem]"
            style={{
              fontVariationSettings:
                '"opsz" 84, "SOFT" 55, "WONK" 1, "wght" 550',
              letterSpacing: "-0.02em",
            }}
          >
            Build confidence for real life.
          </h1>
          <p
            className="mt-6 text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            Halo was created to help teens and young adults develop confidence
            and self-expression in an increasingly digital world. By combining
            psychology-informed practice with AI-powered feedback, Halo makes
            intentional confidence building free and accessible.
          </p>
          <p
            className="mt-5 text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            Our mission is to support emotional well-being by helping teens and
            young adults become more comfortable expressing their thoughts,
            navigating social situations, and developing confidence in their
            everyday lives.
          </p>
          <p
            className="mt-5 text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            Halo is not a therapy service, medical provider, diagnostic tool, or
            emergency response service. Speaking is how people practice here.
            The purpose is confidence, self-expression, and everyday social
            experience.
          </p>
          <div className="mt-10">
            <TransitionLink
              href="/try"
              variant="fade"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)]"
            >
              Start building confidence
            </TransitionLink>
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
          <nav className="flex flex-wrap items-center justify-center gap-4" aria-label="Footer">
            <TransitionLink
              href="/"
              variant="fade"
              className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
            >
              Home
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
