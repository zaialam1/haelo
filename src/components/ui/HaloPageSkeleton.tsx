type HaloPageSkeletonProps = {
  label: string;
};

export function HaloPageSkeleton({ label }: HaloPageSkeletonProps) {
  return (
    <main
      className="flex min-h-dvh w-full flex-col px-5 py-10"
      style={{ background: "var(--background)" }}
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        <div className="halo-skeleton h-3 w-24 rounded-full" />
        <div className="halo-skeleton h-10 w-2/3 rounded-2xl" />
        <div className="halo-skeleton h-4 w-full rounded-full" />
        <div className="halo-skeleton h-4 w-5/6 rounded-full" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="halo-skeleton h-36 rounded-3xl" />
          <div className="halo-skeleton h-36 rounded-3xl" />
        </div>
        <p
          className="mt-2 text-sm"
          style={{ color: "var(--foreground-muted)" }}
          aria-live="polite"
        >
          {label}
        </p>
      </div>
    </main>
  );
}
