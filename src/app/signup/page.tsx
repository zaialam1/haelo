import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { getOwnEligibility } from "@/lib/eligibility/server";
import { ticketAllowsPractice } from "@/lib/eligibility/ticket";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Create account | Halo",
  description: "Create a Halo account to save your sessions.",
};

export default async function SignupPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const eligibility = await getOwnEligibility();
    if (!eligibility?.practiceEligible) {
      redirect("/eligibility?next=/signup");
    }
  } else if (!(await ticketAllowsPractice())) {
    redirect("/eligibility?next=/signup");
  }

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
      <SignupForm />
    </AuthShell>
  );
}
