import type { Metadata } from "next";
import { requireHaloOwner } from "@/lib/admin/auth";
import { listUserActivityAction } from "@/lib/admin/userActivityActions";
import { UserActivityClient } from "@/components/admin/UserActivityClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "User activity | Halo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function AdminActivityPage() {
  const gate = await requireHaloOwner();
  if (!gate.ok) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">
          User activity
        </h1>
        <p className="mt-4 text-sm" style={{ color: "var(--foreground-muted)" }}>
          {gate.message}
        </p>
      </main>
    );
  }

  const activity = await listUserActivityAction();
  return <UserActivityClient initial={activity} />;
}
