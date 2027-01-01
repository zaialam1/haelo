import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ProfessionalLoginForm } from "@/components/auth/ProfessionalLoginForm";
import { VerifyEmailPanel } from "@/components/auth/VerifyEmailPanel";
import { readPendingSignup } from "@/lib/auth/pendingSignup";

export const metadata: Metadata = {
  title: "Professional login | Halo",
  description: "Log in to your Halo professional account.",
};

export default async function ProfessionalLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const params = await searchParams;
  const pending = await readPendingSignup();

  return (
    <AuthShell
      brand={
        <>
          <p
            className="inline-flex rounded-full px-3 py-1 text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
            style={{
              color: "var(--violet)",
              backgroundColor:
                "color-mix(in srgb, var(--gold) 45%, var(--rose) 25%, var(--background))",
            }}
          >
            Professional
          </p>
          <h2
            className="mt-5 font-[family-name:var(--font-fraunces)] text-[2.15rem] leading-tight text-[var(--violet)] sm:text-[2.6rem]"
            style={{
              fontVariationSettings: '"opsz" 84, "SOFT" 55, "WONK" 1, "wght" 550',
              letterSpacing: "-0.02em",
            }}
          >
            Welcome back.
          </h2>
        </>
      }
    >
      {pending ? (
        <VerifyEmailPanel
          email={pending.email}
          professional
          expired={params.expired === "1"}
        />
      ) : (
        <Suspense fallback={null}>
          <ProfessionalLoginForm />
        </Suspense>
      )}
    </AuthShell>
  );
}
