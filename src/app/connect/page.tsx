import type { Metadata } from "next";
import { PlanetPage } from "@/components/planets/PlanetPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Connect | Halo",
  description:
    "Build social confidence by exploring how you start conversations, form relationships, and navigate everyday interactions.",
};

export default async function ConnectPage() {
  return <PlanetPage planetId="connect" />;
}
