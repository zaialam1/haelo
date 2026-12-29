import type { Metadata } from "next";
import { PlanetPage } from "@/components/planets/PlanetPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Stand | Halo",
  description:
    "Develop the confidence to express your opinions, establish boundaries, and speak up for what matters to you.",
};

export default async function StandPage() {
  return <PlanetPage planetId="stand" />;
}
