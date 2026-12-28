import type { Metadata } from "next";
import { approveParentTokenAction } from "@/lib/eligibility/actions";
import { HaloLogo } from "@/components/branding/HaloLogo";

export const metadata: Metadata = {
  title: "Permission | Halo",
};

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function EligibilityApprovePage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  const result = token
    ? await approveParentTokenAction(token)
    : { ok: false as const, message: "This permission link is not valid." };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 py-16 sm:px-8">
      <HaloLogo href="/" size="md" />
      <h1
        className="mt-8 font-[family-name:var(--font-fraunces)] text-3xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        {result.ok ? "Permission saved" : "Couldn’t save permission"}
      </h1>
      <p
        className="mt-4 text-[1.0625rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        {result.ok
          ? "You can close this page. The young person can tap Check again on their device."
          : result.message}
      </p>
    </main>
  );
}
