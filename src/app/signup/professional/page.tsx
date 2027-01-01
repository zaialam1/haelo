import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ProfessionalSignupForm } from "@/components/auth/ProfessionalSignupForm";
import { VerifyEmailPanel } from "@/components/auth/VerifyEmailPanel";
import { readPendingSignup } from "@/lib/auth/pendingSignup";
import { getOwnEligibility } from "@/lib/eligibility/server";
import { readTicketState } from "@/lib/eligibility/ticket";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Create professional account | Halo",
  description:
    "Create a Halo professional account to connect with people and recommend scenarios.",
};

export default async function ProfessionalSignupPage() {
  const pending = await readPendingSignup();
  if (pending) {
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
              Halo for counselors, educators, and coaches.
            </h2>
          </>
        }
      >
        <VerifyEmailPanel email={pending.email} professional />
      </AuthShell>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const eligibility = await getOwnEligibility();
    if (!eligibility?.adult) {
      redirect("/eligibility?next=/signup/professional");
    }
  } else {
    const ticket = await readTicketState();
    if (ticket.kind !== "active" || !ticket.eligible || ticket.ageBand !== "18_plus") {
      redirect("/eligibility?next=/signup/professional");
    }
  }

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
            Halo for counselors, educators, and coaches.
          </h2>
        </>
      }
    >
      <ProfessionalSignupForm />
    </AuthShell>
  );
}
