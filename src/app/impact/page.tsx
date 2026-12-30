import type { Metadata } from "next";
import { ImpactDashboard } from "@/components/impact/ImpactDashboard";

export const metadata: Metadata = {
  title: "Impact | Halo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ImpactPage() {
  return <ImpactDashboard />;
}
