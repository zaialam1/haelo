import type { Metadata } from "next";
import { requireHaloAdmin } from "@/lib/admin/auth";
import {
  listOpenReportsAction,
  listPendingProfessionalsAction,
} from "@/lib/admin/actions";
import { AdminReviewClient } from "@/components/admin/AdminReviewClient";

export const metadata: Metadata = {
  title: "Owner review | Halo",
};

export default async function AdminPage() {
  const gate = await requireHaloAdmin();
  if (!gate.ok) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="font-[family-name:var(--font-fraunces)] text-3xl">
          Owner review
        </h1>
        <p className="mt-4 text-sm" style={{ color: "var(--foreground-muted)" }}>
          {gate.message}
        </p>
      </main>
    );
  }

  const [professionals, reports] = await Promise.all([
    listPendingProfessionalsAction(),
    listOpenReportsAction(),
  ]);

  return (
    <AdminReviewClient
      professionals={professionals.rows}
      reports={reports.rows}
    />
  );
}
