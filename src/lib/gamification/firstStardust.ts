/** Shared copy and rules for the reward after a first eligible session. */

export const FIRST_STARDUST_EVENT = "halo:first-stardust";

export function firstStardustCopy(amount: number) {
  return {
    title: `You earned ${amount} Stardust!`,
    body: "That’s for finishing your first session. Spend it on decorations for your Universe.",
  };
}

export function readFirstStardust(metadata: unknown): { amount: number; sessionId: string } | null {
  const meta = (metadata ?? {}) as { firstStardust?: unknown; sessionId?: unknown };
  return typeof meta.firstStardust === "number" && meta.firstStardust > 0 && typeof meta.sessionId === "string"
    ? { amount: meta.firstStardust, sessionId: meta.sessionId }
    : null;
}

/** Client only. Remembers in this tab that the first reward was already shown. */
export function noteFirstStardustShown() {
  try {
    sessionStorage.setItem("halo-first-stardust-shown", "1");
  } catch {}
}

export function firstStardustShown(): boolean {
  try {
    return sessionStorage.getItem("halo-first-stardust-shown") === "1";
  } catch {
    return false;
  }
}

/** Client only. The toast in the root layout survives the next navigation. */
export function announceFirstStardust(amount: number) {
  window.dispatchEvent(new CustomEvent(FIRST_STARDUST_EVENT, { detail: amount }));
}
