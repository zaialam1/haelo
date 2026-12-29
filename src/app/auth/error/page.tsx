import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { resolvePostAuthPathAction } from "@/lib/auth/postAuth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Link didn't work | Halo",
  description: "That email link didn't work.",
};

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const params = await searchParams;
  const isRecovery = params.reason === "recovery";

  if (!isRecovery) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (
      user &&
      !user.is_anonymous &&
      (user.email_confirmed_at || user.confirmed_at)
    ) {
      const next = await resolvePostAuthPathAction("/home", "/home");
      redirect(next);
    }
  }

  return (
    <AuthShell
      brand={
        <>
          <h2
            className="text-balance font-[family-name:var(--font-fraunces)] text-[2.15rem] leading-tight text-[var(--violet)] sm:text-[2.6rem]"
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
      <div className="flex flex-col gap-5">
        <h1
          className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight text-[var(--foreground)] sm:text-[2rem]"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            letterSpacing: "-0.015em",
          }}
        >
          {isRecovery ? "Couldn’t reset password" : "Couldn’t confirm"}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--foreground-muted)]">
          {isRecovery ? (
            <>
              This reset link has expired or already been used. Request a new
              one. If you&rsquo;re already logged in, you can change your
              password in Settings.
            </>
          ) : (
            <>
              This confirmation link has expired or already been used. If you
              already confirmed, log in. Otherwise sign up again for a new
              link.
            </>
          )}
        </p>
        <Link
          href={isRecovery ? "/forgot-password" : "/signup"}
          className="inline-flex w-full items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--on-violet)] shadow-[0_10px_28px_color-mix(in_srgb,var(--violet)_30%,transparent)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          {isRecovery ? "Request a new reset link" : "Back to sign up"}
        </Link>
        <p className="text-center text-sm text-[var(--foreground)]">
          {isRecovery ? (
            <>
              Remembered it?{" "}
              <Link
                href="/login"
                className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
              >
                Log in
              </Link>
            </>
          ) : (
            <>
              Already confirmed?{" "}
              <Link
                href="/login"
                className="font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
              >
                Log in
              </Link>
            </>
          )}
        </p>
      </div>
    </AuthShell>
  );
}
