"use client";

const OPTIONS = [
  { value: 1, label: "Very uncomfortable" },
  { value: 2, label: "A little uncomfortable" },
  { value: 3, label: "Somewhere in between" },
  { value: 4, label: "Pretty comfortable" },
  { value: 5, label: "Very comfortable" },
] as const;

type ComfortCheckInProps = {
  value: number | null;
  onChange: (value: number | null) => void;
  accentColor?: string;
};

/**
 * Optional self-report. Not a validated psychological scale.
 * Easy to skip. Stored separately from AI metrics.
 */
export function ComfortCheckIn({
  value,
  onChange,
  accentColor = "var(--violet)",
}: ComfortCheckInProps) {
  return (
    <section className="mt-10">
      <p
        className="font-[family-name:var(--font-fraunces)] text-xl leading-snug"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 1, "wght" 500',
        }}
      >
        How comfortable did you feel expressing yourself?
      </p>
      <p
        className="mt-2 text-sm leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        Optional. Skip if you want.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {OPTIONS.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(selected ? null : opt.value)}
              className="min-h-11 rounded-full px-4 py-2 text-sm font-medium transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{
                background: selected
                  ? `color-mix(in srgb, ${accentColor} 28%, var(--surface))`
                  : "color-mix(in srgb, var(--violet) 10%, transparent)",
                color: "var(--foreground)",
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
