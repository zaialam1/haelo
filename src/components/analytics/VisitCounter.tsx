"use client";

import { useEffect } from "react";

let counted = false;

/** Adds one to an anonymous daily total when someone arrives on the site. */
export function VisitCounter() {
  useEffect(() => {
    if (counted || navigator.webdriver) return;
    counted = true;
    const { pathname, origin } = window.location;
    if (/^\/(impact|admin|auth|maintenance)(\/|$)/.test(pathname)) return;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav && nav.type !== "navigate") return;
    // Moving between Halo pages is the same visit.
    if (document.referrer.startsWith(`${origin}/`)) return;
    void fetch("/api/visit", { method: "POST", credentials: "omit", keepalive: true }).catch(() => {});
  }, []);
  return null;
}
