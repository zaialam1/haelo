import { TransitionLink } from "@/components/transitions/TransitionLink";

type StardustChipProps = {
  balance: number;
  href?: string;
  className?: string;
  compact?: boolean;
};

/**
 * Stardust balance chip. Uses the same purple ✦ mark found across Halo
 * (nav, store, streak utilities) instead of a decorative gold dot.
 */
export function StardustChip({
  balance,
  href = "/decorate",
  className,
  compact = false,
}: StardustChipProps) {
  const interactive = Boolean(href);
  const content = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${
        interactive
          ? "transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          : ""
      } ${compact ? "px-2.5 py-1 text-[0.75rem]" : "px-3.5 py-1.5 text-sm"} ${className ?? ""}`}
      style={{
        background: "color-mix(in srgb, var(--violet) 12%, var(--surface))",
        color: "var(--foreground)",
        border: "1px solid color-mix(in srgb, var(--violet) 28%, transparent)",
      }}
    >
      <span
        aria-hidden="true"
        className="inline-flex leading-none"
        style={{
          color: "var(--violet)",
          fontSize: compact ? "0.7rem" : "0.8rem",
        }}
      >
        ✦
      </span>
      <span className="tabular-nums" data-balance>
        {balance}
      </span>
      <span className="font-medium" style={{ color: "var(--foreground-muted)" }}>
        Stardust
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <TransitionLink href={href} variant="fade" aria-label={`${balance} Stardust`}>
      {content}
    </TransitionLink>
  );
}
