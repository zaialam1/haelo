import type { ReactNode } from "react";
import Link from "next/link";
import { ThemeIconCorner } from "@/components/theme/ThemeIconToggle";

export function LegalDocument({
  title,
  effectiveDate,
  children,
}: {
  title: string;
  effectiveDate: string;
  children: ReactNode;
}) {
  return (
    <main className="relative mx-auto max-w-2xl px-5 py-16 sm:px-8">
      <ThemeIconCorner />
      <h1
        className="font-[family-name:var(--font-fraunces)] text-3xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        {title}
      </h1>
      <p
        className="mt-3 text-sm"
        style={{ color: "var(--foreground-muted)" }}
      >
        Effective date: {effectiveDate}
      </p>
      <div
        className="legal-copy mt-8 space-y-8 text-[1.0625rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        {children}
      </div>
      <Link
        href="/"
        className="mt-10 inline-flex text-sm font-semibold text-[var(--violet)] underline-offset-4 hover:underline"
      >
        Back to home
      </Link>
    </main>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-8 space-y-3">
      <h2
        className="font-[family-name:var(--font-fraunces)] text-xl"
        style={{
          color: "var(--foreground)",
          fontVariationSettings: '"opsz" 48, "SOFT" 40, "WONK" 1, "wght" 550',
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
