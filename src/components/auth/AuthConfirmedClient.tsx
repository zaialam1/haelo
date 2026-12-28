"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ThemeIconCorner } from "@/components/theme/ThemeIconToggle";

export function AuthConfirmedClient({ nextPath }: { nextPath: string }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(nextPath);
  }, [nextPath, router]);

  return (
    <main
      className="relative flex min-h-dvh items-center justify-center px-6"
      style={{ background: "var(--universe-map)" }}
    >
      <ThemeIconCorner />
      <p className="text-sm text-[var(--foreground-muted)]" role="status">
        Email confirmed.
      </p>
    </main>
  );
}
