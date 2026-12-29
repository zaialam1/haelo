const LINK = "font-semibold text-[var(--violet)] underline-offset-2 hover:underline";

/**
 * Explains that this browser is continuing an earlier age check.
 * There is deliberately no way to reset an under-18 answer here.
 */
export function EarlierRegistration({
  kind,
}: {
  kind: "blocked" | "waiting" | "approved" | "adult";
}) {
  const detail = {
    blocked: "An age check was already completed in this browser.",
    waiting: "Someone already did the age check in this browser and entered an age under 18.",
    approved: "A parent or guardian approved the registration started in this browser.",
    adult: "This uses the age check completed earlier in this browser.",
  }[kind];

  return (
    <aside
      aria-label="Earlier registration"
      className="rounded-2xl border px-4 py-3 text-sm leading-relaxed"
      style={{
        background: "color-mix(in srgb, var(--violet) 8%, var(--surface))",
        borderColor: "var(--surface-border)",
        color: "var(--foreground-muted)",
      }}
    >
      <p className="font-semibold" style={{ color: "var(--foreground)" }}>
        Continuing an earlier registration
      </p>
      <p className="mt-1">{detail}</p>
      {kind === "adult" ? (
        <a href="/eligibility?next=/signup" className={`mt-1 inline-flex min-h-11 items-center ${LINK}`}>
          Not you? Do your own age check
        </a>
      ) : (
        <details className="mt-1">
          <summary className={`flex min-h-11 cursor-pointer items-center ${LINK}`}>
            Sharing this device?
          </summary>
          <p>
            This age check can’t be changed here. If you already have an account,{" "}
            <a href="/login" className={LINK}>log in</a>. If someone else started this,{" "}
            <a href="/privacy#contact" className={LINK}>contact us</a> and we’ll help.
          </p>
        </details>
      )}
    </aside>
  );
}
