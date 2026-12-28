"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";
import {
  useOptionalPageTransition,
  type TransitionVariant,
} from "@/components/transitions/PageTransitionProvider";

type TransitionLinkProps = Omit<ComponentProps<typeof Link>, "onClick"> & {
  variant?: TransitionVariant;
  /** Used for warp — usually the planet color */
  accent?: string;
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
};

export function TransitionLink({
  href,
  variant = "fade",
  accent,
  onClick,
  replace,
  scroll,
  prefetch = true,
  className,
  ...rest
}: TransitionLinkProps) {
  const transition = useOptionalPageTransition();
  const mergedClassName = ["halo-btn", className].filter(Boolean).join(" ");

  return (
    <Link
      href={href}
      replace={replace}
      prefetch={prefetch}
      className={mergedClassName}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        if (!transition) return;
        // Allow modified clicks (new tab, etc.)
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }

        e.preventDefault();
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const originX = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
        const originY = ((rect.top + rect.height / 2) / window.innerHeight) * 100;

        transition.navigate({
          href: typeof href === "string" ? href : href.pathname ?? "/",
          variant,
          accent,
          originX,
          originY,
        });
      }}
      // When the transition provider owns navigation, it scrolls under the veil.
      scroll={scroll ?? (transition ? false : undefined)}
    />
  );
}
