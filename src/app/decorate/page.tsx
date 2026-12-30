import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HomeBottomNav } from "@/components/home/HomeBottomNav";
import { HomeNavWithRole } from "@/components/home/HomeNavWithRole";
import { DecorateClient } from "@/components/cosmetics/DecorateClient";
import { loadCosmeticsStateForUser } from "@/lib/cosmetics/data";
import { getUniversePlanetEvolutionLevels } from "@/lib/planets/data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Decorate | Halo",
  description: "Unlock decorations and add them to your Universe.",
};

export default async function DecoratePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login?next=/decorate");
  }

  const [loaded, levels] = await Promise.all([
    loadCosmeticsStateForUser(user.id),
    getUniversePlanetEvolutionLevels(user.id),
  ]);
  const state = loaded ?? {
    balance: 0,
    owned: [],
    assignments: [],
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden">
      <div
        className="universe-nebula-stars pointer-events-none absolute inset-0 z-0 opacity-40"
        aria-hidden="true"
      />
      <HomeNavWithRole />
      <main className="relative z-10 w-full pb-28 pt-16 sm:pt-20">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-8 lg:px-12">
          <DecorateClient initialState={state} levels={levels} />
        </div>
      </main>
      <HomeBottomNav />
    </div>
  );
}
