import type { Metadata } from "next";
import Link from "next/link";
import { ThemeIconCorner } from "@/components/theme/ThemeIconToggle";

export const metadata: Metadata = {
  title: "Halo is paused",
  robots: { index: false, follow: false },
};

export default function MaintenancePage() {
  return (
    <main className="relative mx-auto max-w-lg px-5 py-16 sm:px-8">
      <ThemeIconCorner />
      <h1
        className="font-[family-name:var(--font-fraunces)] text-3xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        Halo is paused
      </h1>
      <div
        className="mt-4 space-y-4 text-[1.0625rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        <p>Halo is briefly paused for an update. Practice will reopen shortly.</p>
        <p>You can still read the Privacy Policy and Terms.</p>
      </div>
      <div className="mt-8 flex flex-wrap gap-4 text-sm font-semibold">
        <Link
          href="/privacy"
          className="text-[var(--violet)] underline-offset-4 hover:underline"
        >
          Privacy Policy
        </Link>
        <Link
          href="/terms"
          className="text-[var(--violet)] underline-offset-4 hover:underline"
        >
          Terms
        </Link>
      </div>
    </main>
  );
}
