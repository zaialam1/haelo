"use client";

import { HaloLogo } from "@/components/branding/HaloLogo";
import { ThemeIconToggle } from "@/components/theme/ThemeIconToggle";
import { TransitionLink } from "@/components/transitions/TransitionLink";

export function SiteHeader() {
  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        borderColor: "color-mix(in srgb, var(--rose) 35%, transparent)",
        backgroundColor:
          "color-mix(in srgb, var(--rose) 10%, var(--background) 90%)",
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <HaloLogo href="/" size="md" priority />

        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Account">
          <ThemeIconToggle />
          <TransitionLink
            href="/login"
            variant="fade"
            className="rounded-full px-3 py-2 text-sm font-semibold text-[var(--violet)] transition-colors hover:bg-[color-mix(in_srgb,var(--rose)_30%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)] sm:px-4"
          >
            Log in
          </TransitionLink>
          <TransitionLink
            href="/signup"
            variant="fade"
            className="hidden rounded-full px-3 py-2 text-sm font-semibold text-[var(--violet)] transition-colors hover:bg-[color-mix(in_srgb,var(--rose)_30%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)] sm:inline-flex sm:px-4"
          >
            Create account
          </TransitionLink>
          <TransitionLink
            href="/try"
            variant="fade"
            onClick={() => {
              void import("@/lib/analytics/track")
                .then((m) =>
                  m.trackEvent("try_halo_clicked", { placement: "header" }),
                )
                .catch(() => {});
            }}
            aria-label="Start building confidence"
            className="rounded-full bg-[var(--violet)] px-5 py-2.5 text-sm font-semibold text-[var(--on-violet)] shadow-[0_8px_22px_color-mix(in_srgb,var(--violet)_38%,transparent)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)] sm:px-6"
          >
            Start
          </TransitionLink>
        </nav>
      </div>
    </header>
  );
}
