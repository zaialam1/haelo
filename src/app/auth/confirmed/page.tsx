import type { Metadata } from "next";
import Link from "next/link";
import { AuthConfirmedClient } from "@/components/auth/AuthConfirmedClient";
import { AuthShell } from "@/components/auth/AuthShell";
import { safeNextPath } from "@/lib/auth/paths";
import { resolvePostAuthPathAction } from "@/lib/auth/postAuth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Email confirmed | Halo",
  description: "Your Halo email is confirmed.",
};

export default async function AuthConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; status?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const confirmed =
    Boolean(user) &&
    !user?.is_anonymous &&
    Boolean(user?.email_confirmed_at || user?.confirmed_at);

  if (confirmed) {
    const next = await resolvePostAuthPathAction(
      safeNextPath(params.next, "/home"),
      "/home",
    );
    return <AuthConfirmedClient nextPath={next} />;
  }

  if (user && !user.is_anonymous && !confirmed) {
    redirect("/login");
  }

  // Token already used, opened on another device, or PKCE could not finish.
  // Verification itself may already have succeeded, so this is not an error.
  if (params.status === "login") {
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
            Email confirmation
          </h1>
          <p className="text-sm leading-relaxed text-[var(--foreground-muted)]">
            If this email is already verified, log in to continue. If the link
            expired before it was used, sign up again for a new one.
          </p>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--on-violet)] shadow-[0_10px_28px_color-mix(in_srgb,var(--violet)_30%,transparent)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            Log in
          </Link>
        </div>
      </AuthShell>
    );
  }

  redirect("/login");
}
