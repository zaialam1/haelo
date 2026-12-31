"use client";

import Link from "next/link";
import { useState } from "react";
import {
  setProfessionalVerificationAction,
  updateReportStatusAction,
} from "@/lib/admin/actions";

type ProfessionalRow = {
  user_id: string;
  display_name: string;
  professional_type: string;
  organization_name: string | null;
  verification_status: string;
};

type ReportRow = {
  id: string;
  object_type: string;
  reason: string;
  details: string | null;
  status: string;
};

export function AdminReviewClient({
  professionals,
  reports,
}: {
  professionals: ProfessionalRow[];
  reports: ReportRow[];
}) {
  const [message, setMessage] = useState<string | null>(null);

  return (
    <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <h1
        className="font-[family-name:var(--font-fraunces)] text-3xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        Owner review
      </h1>
      <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
        This page is for the Halo owner. It is not emergency monitoring.
      </p>
      <p className="mt-5">
        <Link
          href="/admin/activity"
          className="inline-flex min-h-11 items-center rounded-full bg-[var(--violet)] px-4 py-2 text-sm font-semibold text-[var(--on-violet)]"
        >
          User Activity
        </Link>
      </p>
      {message ? <p className="mt-4 text-sm">{message}</p> : null}

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Pending professionals</h2>
        {professionals.length === 0 ? (
          <p className="mt-3 text-sm" style={{ color: "var(--foreground-muted)" }}>
            No pending professional accounts.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {professionals.map((row) => (
              <li
                key={row.user_id}
                className="rounded-2xl border px-4 py-4"
                style={{ borderColor: "var(--hairline)" }}
              >
                <p className="font-semibold">{row.display_name}</p>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                  {row.professional_type}
                  {row.organization_name ? ` · ${row.organization_name}` : ""}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className="rounded-full bg-[var(--violet)] px-4 py-2 text-sm font-semibold text-[var(--on-violet)]"
                    onClick={() => {
                      void setProfessionalVerificationAction({
                        userId: row.user_id,
                        status: "verified",
                      }).then((result) =>
                        setMessage(result.ok ? "Verified." : result.message ?? "Failed."),
                      );
                    }}
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    className="rounded-full border px-4 py-2 text-sm font-semibold"
                    onClick={() => {
                      void setProfessionalVerificationAction({
                        userId: row.user_id,
                        status: "rejected",
                      }).then((result) =>
                        setMessage(result.ok ? "Rejected." : result.message ?? "Failed."),
                      );
                    }}
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Open reports</h2>
        {reports.length === 0 ? (
          <p className="mt-3 text-sm" style={{ color: "var(--foreground-muted)" }}>
            No open reports.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {reports.map((row) => (
              <li
                key={row.id}
                className="rounded-2xl border px-4 py-4"
                style={{ borderColor: "var(--hairline)" }}
              >
                <p className="font-semibold">{row.reason}</p>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                  {row.object_type}
                  {row.details ? ` · ${row.details}` : ""}
                </p>
                <button
                  type="button"
                  className="mt-3 rounded-full bg-[var(--violet)] px-4 py-2 text-sm font-semibold text-[var(--on-violet)]"
                  onClick={() => {
                    void updateReportStatusAction({
                      reportId: row.id,
                      status: "reviewed",
                    }).then((result) =>
                      setMessage(result.ok ? "Marked reviewed." : result.message ?? "Failed."),
                    );
                  }}
                >
                  Mark reviewed
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
