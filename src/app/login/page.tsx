import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { VerifyEmailPanel } from "@/components/auth/VerifyEmailPanel";
import { readPendingSignup } from "@/lib/auth/pendingSignup";

export const metadata: Metadata = {
  title: "Log in | Halo",
  description: "Log in to Halo.",
};

export default async function LoginPage({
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
          <h2
            className="text-balance font-[family-name:var(--font-fraunces)] text-[2.15rem] leading-tight text-[var(--violet)] sm:text-[2.6rem] lg:text-[2.85rem]"
            style={{
              fontVariationSettings: '"opsz" 84, "SOFT" 55, "WONK" 1, "wght" 550',
              letterSpacing: "-0.02em",
            }}
          >
            Build confidence for real life.
          </h2>
        </>
      }
    >
      {pending ? (
        <VerifyEmailPanel
          email={pending.email}
          professional={pending.professional}
          expired={params.expired === "1"}
        />
      ) : (
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      )}
    </AuthShell>
  );
}
