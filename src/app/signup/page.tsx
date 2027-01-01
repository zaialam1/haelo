import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";
import { VerifyEmailPanel } from "@/components/auth/VerifyEmailPanel";
import { readPendingSignup } from "@/lib/auth/pendingSignup";
import { getOwnEligibility } from "@/lib/eligibility/server";
import { EarlierRegistration } from "@/components/eligibility/EarlierRegistration";
import { continuesEarlierCheck } from "@/lib/eligibility/flow";
import { readTicketCreatedAt, readTicketState } from "@/lib/eligibility/ticket";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Create account | Halo",
  description: "Create a Halo account to save your sessions.",
};

export default async function SignupPage() {
  const pending = await readPendingSignup();
  if (pending) {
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
        <VerifyEmailPanel
          email={pending.email}
          professional={pending.professional}
        />
      </AuthShell>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let earlier: ReturnType<typeof continuesEarlierCheck> = null;
  if (user) {
    const eligibility = await getOwnEligibility();
    if (!eligibility?.practiceEligible) {
      redirect("/eligibility?next=/signup");
    }
  } else {
    const ticket = await readTicketState();
    if (ticket.kind !== "active" || !ticket.eligible) {
      redirect("/eligibility?next=/signup");
    }
    earlier = continuesEarlierCheck(
      ticket,
      ticket.status === "parent_approved" ? null : await readTicketCreatedAt(),
    );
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
      <SignupForm notice={earlier ? <EarlierRegistration kind={earlier} /> : null} />
    </AuthShell>
  );
}
