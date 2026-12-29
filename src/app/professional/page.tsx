import type { Metadata } from "next";
import { HomeNav } from "@/components/home/HomeNav";
import { ProfessionalMarketing } from "@/components/professional/ProfessionalMarketing";
import { ProfessionalHomeExperience } from "@/components/professional/ProfessionalHomeExperience";
import { listMyConnections } from "@/lib/connections/data";
import { getOnboardingSnapshot } from "@/lib/onboarding/data";
import { hasSeenMilestone } from "@/lib/preferences/types";
import { getProfessionalContext } from "@/lib/professional";
import { listProfessionalSentRecommendations } from "@/lib/recommendations";
import { formatUsernameDisplay } from "@/lib/profiles/username";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Professional | Halo",
  description:
    "Halo Professional Mode. Recommend confidence and self-expression practice while keeping recordings private.",
};

export default async function ProfessionalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Anonymous guest sessions are not product accounts — show marketing, not
  // a personal-shell nav whose Settings link bounces them back into /try.
  if (!user || user.is_anonymous) {
    return <ProfessionalMarketing />;
  }

  const ctx = await getProfessionalContext();
  if (!ctx) {
    return <ProfessionalMarketing />;
  }

  if (!ctx.isProfessional) {
    return (
      <div
        className="relative min-h-dvh"
        style={{ background: "var(--background)" }}
      >
        <HomeNav />
        <main className="mx-auto max-w-lg px-4 pb-28 pt-24 sm:px-6">
          <h1
            className="font-[family-name:var(--font-fraunces)] text-2xl"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 550',
            }}
          >
            Professional Mode
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--foreground-muted)]">
            This layer is for Halo professional accounts. Your account is a
            personal Halo account.
          </p>
          <ProfessionalMarketing compact />
        </main>
      </div>
    );
  }

  const [connections, sent, onboarding] = await Promise.all([
    listMyConnections(),
    listProfessionalSentRecommendations(ctx.profile.id),
    getOnboardingSnapshot(ctx.profile.id),
  ]);

  const connectedCount = connections.filter((c) => c.status === "accepted").length;
  const pendingIncomingCount = connections.filter(
    (c) => c.status === "pending" && c.recipientUserId === ctx.profile.id,
  ).length;
  const pending = ctx.verificationStatus === "pending";
  const usernameDisplay = ctx.profile.username
    ? formatUsernameDisplay(ctx.profile.username)
    : null;
  const showIntro = !hasSeenMilestone(
    onboarding.preferences,
    "professional_discovered",
  );

  return (
    <div
      className="relative flex min-h-dvh flex-1 flex-col"
      style={{ background: "var(--professional-page)" }}
    >
      <HomeNav
        showModeSwitch
        professionalUsername={usernameDisplay}
        professionalVerified={ctx.isVerified}
        professionalPending={pending}
      />
      <ProfessionalHomeExperience
        displayName={ctx.professional?.displayName ?? null}
        usernameDisplay={usernameDisplay}
        verified={ctx.isVerified}
        pending={pending}
        connectedCount={connectedCount}
        pendingIncomingCount={pendingIncomingCount}
        recentRecommendationCount={sent.length}
        showIntro={showIntro}
      />
    </div>
  );
}
