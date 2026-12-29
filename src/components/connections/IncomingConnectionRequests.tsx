"use client";

import { useState } from "react";
import { ConnectionRequestPanel } from "@/components/connections/ConnectionRequestPanel";
import {
  accountRoleDisplayLabel,
  type HaloConnection,
} from "@/lib/connections/types";
import { formatUsernameDisplay } from "@/lib/profiles/username";

/**
 * Requests still waiting for an answer. Notifications can be cleared, so this
 * is where a request can always be found.
 */
export function IncomingConnectionRequests({
  ownUserId,
  connections,
  recipientIsProfessional = false,
}: {
  ownUserId?: string;
  connections: HaloConnection[];
  recipientIsProfessional?: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);

  const waiting = connections.filter(
    (c) =>
      c.status === "pending" &&
      Boolean(ownUserId) &&
      c.recipientUserId === ownUserId &&
      !resolvedIds.includes(c.id),
  );
  if (waiting.length === 0) return null;

  return (
    <section
      className="mb-5 rounded-2xl border px-5 py-5"
      style={{
        background: "var(--surface)",
        borderColor: "var(--surface-border)",
        boxShadow: "var(--shadow-soft)",
      }}
    >
      <h2
        className="font-[family-name:var(--font-fraunces)] text-lg"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 550',
        }}
      >
        Requests
      </h2>
      <ul className="mt-4 space-y-3">
        {waiting.map((c) => (
          <li
            key={c.id}
            className="rounded-2xl border px-4 py-4"
            style={{ borderColor: "var(--hairline)" }}
          >
            {openId === c.id ? (
              <ConnectionRequestPanel
                requestId={c.id}
                recipientIsProfessional={recipientIsProfessional}
                onClose={() => setOpenId(null)}
                onResolved={() => {
                  setResolvedIds((prev) => [...prev, c.id]);
                  setOpenId(null);
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[1.0625rem] font-medium">
                    {c.counterpartUsername
                      ? formatUsernameDisplay(c.counterpartUsername)
                      : "@unknown"}
                  </p>
                  <p
                    className="mt-0.5 text-[0.8125rem]"
                    style={{ color: "var(--foreground-muted)" }}
                  >
                    {accountRoleDisplayLabel(c.counterpartAccountRole)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenId(c.id)}
                  className="min-h-10 rounded-full bg-[var(--violet)] px-4 py-2 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                >
                  View request
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
