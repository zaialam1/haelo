import type { Metadata } from "next";
import { EligibilityFlow } from "@/components/eligibility/EligibilityFlow";
import { attachEligibilityTicketAction } from "@/lib/eligibility/actions";
import { carryForwardSignupEligibility } from "@/lib/eligibility/carryForward";
import { getOwnEligibility, readEligibilityCookie } from "@/lib/eligibility/server";
import { safeNextPath } from "@/lib/auth/paths";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Eligibility | Halo",
};

type PageProps = {
  searchParams: Promise<{ next?: string }>;
};

function safeNext(path: string | undefined): string {
  return safeNextPath(path, "/home");
}

export default async function EligibilityPage({ searchParams }: PageProps) {
  const { next } = await searchParams;
  const nextPath = safeNext(next);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const ticket = await readEligibilityCookie();
    if (ticket?.token && user.is_anonymous) {
      await attachEligibilityTicketAction();
    } else if (!user.is_anonymous) {
      await carryForwardSignupEligibility();
    }
    const eligibility = await getOwnEligibility();
    if (eligibility?.practiceEligible) {
      redirect(user.is_anonymous ? "/try" : nextPath);
    }
    return (
      <EligibilityFlow
        nextPath={user.is_anonymous ? "/try" : nextPath}
        initialStatus={eligibility?.status ?? "unverified"}
      />
    );
  }

  const ticket = await readEligibilityCookie();
  return (
    <EligibilityFlow
      nextPath={nextPath === "/home" ? "/try" : nextPath}
      initialStatus={ticket?.status ?? "unverified"}
    />
  );
}
