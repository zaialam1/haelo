type HaloProcessingProps = {
  message: string;
  className?: string;
};

/**
 * Celestial processing state. The message must describe real work in progress.
 */
export function HaloProcessing({ message, className }: HaloProcessingProps) {
  return (
    <div
      className={`halo-processing ${className ?? ""}`}
      role="status"
      aria-live="polite"
    >
      <span className="halo-processing-orbit" aria-hidden="true">
        <span className="halo-processing-ring" />
        <span className="halo-processing-dot" />
      </span>
      <p className="text-[0.9375rem] leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
        {message}
      </p>
    </div>
  );
}
