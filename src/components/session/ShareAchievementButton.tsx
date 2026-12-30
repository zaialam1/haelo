"use client";

import { useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { shareHalo } from "@/lib/share/shareHalo";

export function ShareAchievementButton({ className }: { className?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "shared" | "error">(
    "idle",
  );

  async function handleShare() {
    const result = await shareHalo(navigator);
    if (result === "cancelled") return;
    if (result === "error") {
      setStatus("error");
      return;
    }
    trackEvent("session_share_clicked", { method: result, surface: "achievement" });
    if (result === "native") {
      setStatus("shared");
      return;
    }
    setStatus("copied");
    window.setTimeout(() => setStatus("idle"), 2500);
  }

  const label =
    status === "copied"
      ? "Link copied"
      : status === "shared"
        ? "Shared"
        : status === "error"
          ? "Couldn’t share. Try again"
          : "Send to a friend";

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void handleShare()}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)] sm:w-auto"
        style={{
          background: "var(--gold)",
          color: "var(--on-warm)",
        }}
      >
        <ShareIcon />
        {label}
      </button>
      <p
        className="mt-2 text-[0.8125rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        Sends an invite and a link. Your answers stay private.
      </p>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 3v12M12 3l4.5 4.5M12 3 7.5 7.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
