"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";

import {
  ENTER_MS,
  resolveScene,
  type TransitionVariant,
} from "@/lib/motion/scenes";

export type { TransitionVariant };

type TransitionRequest = {
  href: string;
  variant: TransitionVariant;
  /** Planet tint */
  accent?: string;
  /** Click origin (viewport %) */
  originX?: number;
  originY?: number;
};

type PageTransitionContextValue = {
  /** Returns false when navigation was skipped (same path). */
  navigate: (
    request: TransitionRequest,
  ) => boolean | void | Promise<boolean | void>;
  /** Soft cover for form submits that redirect via server actions */
  cover: (variant?: TransitionVariant) => void;
  isTransitioning: boolean;
};

const PageTransitionContext = createContext<PageTransitionContextValue | null>(
  null,
);

export function usePageTransition() {
  const ctx = useContext(PageTransitionContext);
  if (!ctx) {
    throw new Error("usePageTransition must be used within PageTransitionProvider");
  }
  return ctx;
}

/** Safe hook when provider might be absent — falls back to plain navigation */
export function useOptionalPageTransition() {
  return useContext(PageTransitionContext);
}

type Phase = "idle" | "leaving" | "entering";

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const [variant, setVariant] = useState<TransitionVariant>("fade");
  const [accent, setAccent] = useState("#5B4B8A");
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const pendingHref = useRef<string | null>(null);
  const pathnameAtStart = useRef<string | null>(null);
  const phaseRef = useRef<Phase>("idle");

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const navigate = useCallback(
    async (request: TransitionRequest) => {
      const currentPhase = phaseRef.current;
      const target = request.href;
      if (target === pathname || target === `${pathname}/`) {
        return false;
      }

      // Same page with a different query: nothing to cover.
      if (target.split(/[?#]/)[0] === pathname) {
        router.push(target);
        return true;
      }

      // Never leave a TransitionLink click dead if a prior transition is mid-flight.
      if (currentPhase !== "idle") {
        router.push(target);
        return true;
      }

      pendingHref.current = target;
      pathnameAtStart.current = pathname;
      phaseRef.current = "leaving";
      const scene = resolveScene(pathname, target, request.variant, {
        compact: window.matchMedia("(max-width: 639px)").matches,
      });
      setVariant(scene.variant);
      setAccent(request.accent ?? scene.accent ?? "#5B4B8A");
      setOrigin({
        x: scene.originX ?? request.originX ?? 50,
        y: scene.originY ?? request.originY ?? 50,
      });
      setPhase("leaving");

      // Start the destination load immediately. The overlay can finish
      // without holding navigation for the animation duration.
      try {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      } catch {
        window.scrollTo(0, 0);
      }

      router.push(target);
      return true;
    },
    [pathname, router],
  );

  const cover = useCallback((nextVariant: TransitionVariant = "fade") => {
    if (phaseRef.current !== "idle") return;
    pendingHref.current = "__await_route__";
    pathnameAtStart.current = pathname;
    phaseRef.current = "leaving";
    setVariant(nextVariant);
    setAccent("#5B4B8A");
    setOrigin({ x: 50, y: 50 });
    setPhase("leaving");
  }, [pathname]);

  // Route changed while leaving → start enter reveal
  useEffect(() => {
    if (phase !== "leaving") return;
    if (!pendingHref.current) return;
    if (pathname === pathnameAtStart.current) return;

    pendingHref.current = null;
    phaseRef.current = "entering";
    setPhase("entering");
  }, [pathname, phase]);

  // Entering must own its own timeout so leave→enter cleanup can't cancel idle
  useEffect(() => {
    if (phase !== "entering") return;
    const t = window.setTimeout(() => {
      phaseRef.current = "idle";
      setPhase("idle");
    }, ENTER_MS[variant]);
    return () => window.clearTimeout(t);
  }, [phase, variant, pathname]);

  // Safety: if navigation stalls while leaving, clear overlay
  useEffect(() => {
    if (phase !== "leaving") return;
    const t = window.setTimeout(() => {
      phaseRef.current = "idle";
      setPhase("idle");
      pendingHref.current = null;
    }, 4000);
    return () => window.clearTimeout(t);
  }, [phase, pathname]);

  const active = phase !== "idle";
  const leaving = phase === "leaving";
  const entering = phase === "entering";

  const overlayStyle = {
    ["--warp-accent" as string]: accent,
    ["--warp-x" as string]: `${origin.x}%`,
    ["--warp-y" as string]: `${origin.y}%`,
  } as CSSProperties;

  return (
    <PageTransitionContext.Provider
      value={{ navigate, cover, isTransitioning: active }}
    >
      {children}
      <div
        className={[
          "halo-page-transition",
          `halo-page-transition--${variant}`,
          leaving ? "is-leaving" : "",
          entering ? "is-entering" : "",
          active ? "is-active" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={{
          ...overlayStyle,
          // Entering is visual only — never trap clicks after the leave cover
          pointerEvents: leaving ? "auto" : "none",
        }}
        aria-hidden={!active}
      >
        {variant === "warp" && (
          <>
            <div className="halo-warp-burst" />
            <div className="halo-warp-veil" />
            <div className="halo-warp-streaks" />
            <div className="halo-warp-core" />
          </>
        )}
        {variant === "fade" && <div className="halo-fade-veil" />}
        {variant === "return" && (
          <>
            <div className="halo-return-disc" />
            <div className="halo-return-ring" />
          </>
        )}
        {variant === "soft" && <div className="halo-soft-veil" />}
        {variant === "dive" && (
          <>
            <div className="halo-dive-veil" />
            <div className="halo-dive-ring" />
            <div className="halo-dive-ring halo-dive-ring--late" />
          </>
        )}
        {variant === "align" && (
          <>
            <div className="halo-soft-veil" />
            <div className="halo-align-light halo-align-light--a" />
            <div className="halo-align-light halo-align-light--b" />
          </>
        )}
        {/* Only appears if the next page is still loading. */}
        {leaving && variant !== "warp" ? (
          <div className="halo-veil-orbit">
            <span />
          </div>
        ) : null}
      </div>
    </PageTransitionContext.Provider>
  );
}
