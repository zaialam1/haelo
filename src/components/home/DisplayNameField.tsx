"use client";

import { useId, useState } from "react";
import { updateDisplayName } from "@/lib/auth/account";
import { DISPLAY_NAME_MAX } from "@/lib/auth/displayName";

const NAME_BUTTON =
  "rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--violet)] transition-colors hover:bg-[var(--violet-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)] disabled:opacity-50";

export function DisplayNameField({ initial }: { initial: string }) {
  const id = useId();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(value: string) {
    setBusy(true);
    const result = await updateDisplayName(value);
    setBusy(false);
    if (!result.ok) {
      setMessage("Couldn’t save that. Try again.");
      return;
    }
    setSaved(result.name);
    setDraft(result.name);
    setEditing(false);
    setMessage(result.name ? "Saved." : "Name removed.");
  }

  return (
    <div>
      <dt className="text-xs font-semibold" style={{ color: "var(--foreground-muted)" }}>
        Name or nickname
      </dt>
      <dd className="mt-1">
        {editing ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void save(draft);
            }}
          >
            <label htmlFor={id} className="sr-only">
              Name or nickname
            </label>
            <input
              id={id}
              autoFocus
              autoComplete="off"
              maxLength={DISPLAY_NAME_MAX}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              aria-describedby={`${id}-hint`}
              className="ph-no-capture block min-h-11 w-full rounded-xl border border-[var(--surface-border)] bg-[var(--background)] px-3 text-base focus-visible:outline-2 focus-visible:outline-[var(--violet)]"
            />
            <p id={`${id}-hint`} className="mt-1.5 text-sm" style={{ color: "var(--foreground-muted)" }}>
              Optional. Other users don’t see this.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className={NAME_BUTTON}>
                Save
              </button>
              {saved ? (
                <button type="button" disabled={busy} onClick={() => void save("")} className={NAME_BUTTON}>
                  Remove
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraft(saved);
                  setEditing(false);
                  setMessage("");
                }}
                className={NAME_BUTTON}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[1.0625rem] font-medium break-all">{saved || "Not set"}</span>
            <button
              type="button"
              onClick={() => {
                setMessage("");
                setEditing(true);
              }}
              className={NAME_BUTTON}
            >
              {saved ? "Edit name" : "Add name"}
            </button>
          </div>
        )}
        <p role="status" className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {message}
        </p>
      </dd>
    </div>
  );
}
