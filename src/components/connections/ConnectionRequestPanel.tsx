"use client";

import { HaloOrbit } from "@/components/ui/HaloOrbit";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  getPendingConnectionRequestAction,
  respondToConnectionRequestAction,
} from "@/lib/connections/actions";
import { markNotificationReadAction } from "@/lib/notifications/actions";
import { formatUsernameDisplay } from "@/lib/profiles/username";
import type { AccountRole } from "@/lib/profiles/types";
import { ReportModal } from "@/components/safety/ReportModal";
import { blockUserAction } from "@/lib/safety/actions";

type Props = {
  /** The pending connection being answered */
  requestId: string | null;
  /** Present when opened from a notification, so it can be marked read */
  notificationId?: string;
  onClose: () => void;
  onResolved: () => void;
  /** When recipient is also a professional */
  recipientIsProfessional?: boolean;
};

export function ConnectionRequestPanel({
  requestId,
  notificationId,
  onClose,
  onResolved,
  recipientIsProfessional = false,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"accepted" | "declined" | null>(null);
  const [requesterUsername, setRequesterUsername] = useState<string | null>(
    null,
  );
  const [requesterUserId, setRequesterUserId] = useState<string | null>(null);
  const [requesterRole, setRequesterRole] = useState<AccountRole>("user");
  const [connectionId, setConnectionId] = useState<string | null>(
    requestId,
  );
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!requestId) {
        setLoading(false);
        setError("Connection request not found.");
        return;
      }
      const result = await getPendingConnectionRequestAction(requestId);
      if (cancelled) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setConnectionId(result.connection.id);
      setRequesterUsername(result.connection.requesterUsername);
      setRequesterUserId(result.connection.requesterUserId);
      setRequesterRole(result.connection.requesterAccountRole);
      if (notificationId) void markNotificationReadAction(notificationId);
    })();
    return () => {
      cancelled = true;
    };
  }, [notificationId, requestId]);

  async function markRead() {
    if (notificationId) await markNotificationReadAction(notificationId);
  }

  async function respond(decision: "accepted" | "declined") {
    if (!connectionId) return;
    setBusy(true);
    setError(null);
    await markRead();
    const result = await respondToConnectionRequestAction(
      connectionId,
      decision,
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setDone(decision === "accepted" ? "accepted" : "declined");
    onResolved();
    startTransition(() => router.refresh());
  }

  const requesterIsProfessional = requesterRole === "professional";
  const mutualRecommend =
    recipientIsProfessional && requesterIsProfessional;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className="font-[family-name:var(--font-fraunces)] text-lg tracking-tight"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 550',
              color: "var(--foreground)",
            }}
          >
            Connection request
          </p>
          <p
            className="mt-1 text-sm"
            style={{ color: "var(--foreground-muted)" }}
          >
            {requesterUsername
              ? `${formatUsernameDisplay(requesterUsername)} wants to connect with you on Halo.`
              : "Someone wants to connect with you on Halo."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void markRead();
            onClose();
          }}
          className="rounded-full px-2 py-0.5 text-lg leading-none transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{ color: "var(--foreground-muted)" }}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      {loading ? (
        <p
          className="inline-flex items-center gap-2 text-sm"
          style={{ color: "var(--foreground-muted)" }}
        >
          <HaloOrbit size={18} />
          Loading…
        </p>
      ) : done === "accepted" ? (
        <p className="text-sm font-semibold" style={{ color: "var(--violet)" }}>
          Connected
        </p>
      ) : done === "declined" ? (
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          Request declined.
        </p>
      ) : (
        <>
          {requesterUsername ? (
            <div>
              <p
                className="font-[family-name:var(--font-fraunces)] text-xl"
                style={{
                  fontVariationSettings:
                    '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 550',
                }}
              >
                {formatUsernameDisplay(requesterUsername)}
              </p>
              {requesterIsProfessional ? (
                <p
                  className="mt-1 text-xs font-semibold uppercase tracking-[0.1em]"
                  style={{ color: "var(--violet)" }}
                >
                  Professional
                </p>
              ) : null}
            </div>
          ) : null}

          <div
            className="rounded-2xl border px-4 py-4"
            style={{ borderColor: "var(--hairline)" }}
          >
            <p className="text-sm font-semibold text-[var(--foreground)]">
              Connecting lets them:
            </p>
            <ul
              className="mt-2 space-y-1 text-sm leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              <li>recommend scenarios to you</li>
            </ul>
            {mutualRecommend ? (
              <p
                className="mt-3 text-sm leading-relaxed"
                style={{ color: "var(--foreground-muted)" }}
              >
                Because you&rsquo;re both professionals, you&rsquo;ll also be able
                to recommend scenarios to each other once connected.
              </p>
            ) : null}
            <p
              className="mt-3 text-xs font-semibold uppercase tracking-[0.1em]"
              style={{ color: "var(--violet)" }}
            >
              They will NOT automatically be able to see
            </p>
            <ul
              className="mt-2 space-y-1 text-sm leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              <li>your recordings</li>
              <li>your transcripts</li>
              <li>your AI analyses</li>
              <li>your Journey</li>
              <li>your Journey levels/scores</li>
              <li>your scenario responses</li>
              <li>your My Voice</li>
            </ul>
          </div>

          {error ? (
            <p className="mt-1 text-sm text-[var(--danger)]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy || pending || !connectionId}
              onClick={() => void respond("accepted")}
              className="rounded-full bg-[var(--violet)] px-5 py-3 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 disabled:opacity-70"
            >
              {busy ? "Saving…" : "Accept connection"}
            </button>
            <button
              type="button"
              disabled={busy || pending || !connectionId}
              onClick={() => void respond("declined")}
              className="rounded-full border px-5 py-3 text-sm font-semibold transition-colors hover:bg-[var(--violet-soft)] disabled:opacity-70"
              style={{
                borderColor: "var(--hairline)",
                color: "var(--foreground)",
              }}
            >
              Decline
            </button>
            {requesterUserId ? (
              <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void (async () => {
                      setBusy(true);
                      const result = await blockUserAction(requesterUserId);
                      setBusy(false);
                      if (!result.ok) {
                        setError(result.message ?? "Couldn’t block.");
                        return;
                      }
                      setDone("declined");
                      onResolved();
                      startTransition(() => router.refresh());
                    })();
                  }}
                  className="text-xs font-semibold text-[var(--danger)] underline-offset-2 hover:underline"
                >
                  Block
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="text-xs font-semibold text-[var(--violet)] underline-offset-2 hover:underline"
                >
                  Report
                </button>
              </div>
            ) : null}
          </div>
        </>
      )}

      {requesterUserId ? (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          reportedUserId={requesterUserId}
          reportedUsername={
            requesterUsername
              ? formatUsernameDisplay(requesterUsername)
              : null
          }
          objectType="connection_request"
          objectId={connectionId}
        />
      ) : null}
    </div>
  );
}
