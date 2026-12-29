type HaloPageSkeletonProps = {
  label: string;
};

const STARS = [
  [14, 58],
  [52, 24],
  [94, 46],
  [132, 18],
  [170, 52],
  [206, 30],
] as const;

/** A small constellation draws itself while the page loads. */
export function HaloPageSkeleton({ label }: HaloPageSkeletonProps) {
  return (
    <main
      className="flex min-h-dvh w-full flex-col items-center justify-center px-5 py-10"
      style={{ background: "var(--background)" }}
    >
      <svg
        width="220"
        height="76"
        viewBox="0 0 220 76"
        fill="none"
        className="halo-loading-sky"
        aria-hidden="true"
      >
        {STARS.slice(1).map(([x, y], i) => (
          <line
            key={x}
            x1={STARS[i]![0]}
            y1={STARS[i]![1]}
            x2={x}
            y2={y}
            pathLength={1}
            style={{ animationDelay: `${0.12 + i * 0.16}s` }}
          />
        ))}
        {STARS.map(([x, y], i) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path
              d="M0 -7Q1.2 -1.2 7 0Q1.2 1.2 0 7Q-1.2 1.2 -7 0Q-1.2 -1.2 0 -7Z"
              style={{ animationDelay: `${i * 0.16}s` }}
            />
          </g>
        ))}
      </svg>
      <p
        className="mt-6 text-[0.9375rem]"
        style={{ color: "var(--foreground-muted)" }}
        aria-live="polite"
      >
        {label}
      </p>
    </main>
  );
}
