import type { Metadata } from "next";
import { PlanetPage } from "@/components/planets/PlanetPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore | Halo",
  description:
    "Build self-awareness by reflecting on your values, experiences, identity, and aspirations.",
};

export default async function ExplorePage() {
  return <PlanetPage planetId="explore" />;
}
