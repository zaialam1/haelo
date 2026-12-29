import type { Metadata } from "next";
import { PlanetPage } from "@/components/planets/PlanetPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Express | Halo",
  description:
    "Become more comfortable communicating your thoughts, ideas, and emotions with clarity and confidence.",
};

export default async function ExpressPage() {
  return <PlanetPage planetId="express" />;
}
