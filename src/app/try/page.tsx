import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GuestTryClient } from "@/components/try/GuestTryClient";
import { getOwnEligibility } from "@/lib/eligibility/server";
import { ticketAllowsPractice } from "@/lib/eligibility/ticket";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Try Halo",
  description:
    "Try a short Halo exercise without an account. Create an account anytime to keep your Journey.",
};

type TryPageProps = {
  searchParams: Promise<{ skip?: string }>;
};

export default async function TryPage({ searchParams }: TryPageProps) {
  const { skip } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && !user.is_anonymous) {
    redirect("/home");
  }

  if (!user) {
    const cookieOk = await ticketAllowsPractice();
    if (!cookieOk) {
      redirect("/eligibility?next=/try");
    }
  } else {
    const eligibility = await getOwnEligibility();
    if (!eligibility?.practiceEligible) {
      redirect("/eligibility?next=/try");
    }
  }

  let sessionsUsed = 0;
  let isRepeatGuest = false;
  if (user?.is_anonymous) {
    const { count } = await supabase
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    sessionsUsed = count ?? 0;

    const { count: completed } = await supabase
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "completed");
    isRepeatGuest = (completed ?? 0) > 0 || sessionsUsed > 0;
  }

  return (
    <main
      className="flex min-h-dvh w-full flex-col"
      style={{ background: "var(--universe-map)" }}
    >
      <GuestTryClient
        sessionsUsed={sessionsUsed}
        isRepeatGuest={isRepeatGuest}
        skipPromptId={skip}
      />
    </main>
  );
}
