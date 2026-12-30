import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HomeBottomNav } from "@/components/home/HomeBottomNav";
import { HomeNavWithRole } from "@/components/home/HomeNavWithRole";
import { MilestoneCollection } from "@/components/milestones/MilestoneCollection";
import { loadMilestoneCollection } from "@/lib/gamification/collectionData";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Milestones | Halo",
  description: "Milestones you unlock as you practice in Halo.",
};

export default async function MilestonesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/milestones");
  if (user.is_anonymous) redirect("/try");

  const items = await loadMilestoneCollection(user.id);
  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden">
      <div className="universe-nebula-stars pointer-events-none absolute inset-0 z-0 opacity-40" aria-hidden="true" />
      <HomeNavWithRole />
      <main className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-32 pt-20 sm:px-8 sm:pt-24">
        {items ? (
          <MilestoneCollection items={items} />
        ) : (
          <div className="py-20 text-center" role="alert">
            <h1 className="font-[family-name:var(--font-fraunces)] text-2xl">Couldn’t load your milestones</h1>
            <a href="/milestones" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--violet)]">Try again</a>
          </div>
        )}
      </main>
      <HomeBottomNav />
    </div>
  );
}
