import type { Metadata } from "next";
import { EligibilityFlow } from "@/components/eligibility/EligibilityFlow";
import { attachEligibilityTicketAction } from "@/lib/eligibility/actions";
import { carryForwardSignupEligibility } from "@/lib/eligibility/carryForward";
import { getOwnEligibility, readEligibilityCookie } from "@/lib/eligibility/server";
import { approvedDestination, signedInDestination, signedOutDestination } from "@/lib/eligibility/flow";
import { readTicketState, ticketAccountStage } from "@/lib/eligibility/ticket";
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
    const destination = signedInDestination(nextPath, Boolean(user.is_anonymous), Boolean(eligibility?.adult));
    if (eligibility?.practiceEligible) {
      redirect(destination);
    }
    return (
      <EligibilityFlow
        nextPath={destination}
        signedIn
        initialStatus={eligibility ? eligibility.status : "unavailable"}
        initialRequest={eligibility?.pendingParentEmail ? "sent" : "none"}
      />
    );
  }

  const state = await readTicketState();
  if (state.kind === "active" && state.status === "parent_approved") {
    redirect(approvedDestination(nextPath));
  }
  const stage = state.kind === "used" ? await ticketAccountStage() : null;
  const initialStatus =
    stage === "guest"
      ? "unverified"
      : state.kind === "blocked"
          ? "blocked_under_13"
          : state.kind === "active"
            ? state.eligible
              ? "unverified"
              : state.status
            : state.kind === "none"
              ? "unverified"
              : state.kind;
  return (
    <EligibilityFlow
      nextPath={signedOutDestination(nextPath, "cleared_18_plus")}
      approvedPath={approvedDestination(nextPath)}
      initialStatus={initialStatus}
      initialRequest={state.kind === "active" ? state.request : "none"}
      accountConfirmed={stage === "confirmed"}
    />
  );
}
