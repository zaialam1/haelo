"use client";

import { useEffect, useId, useRef } from "react";
import { isDummyTurnstileKey } from "@/lib/security/turnstileKeys";

const SCRIPT_ID = "halo-turnstile-script";

type TurnstileApi = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
      theme?: "light" | "dark" | "auto";
    },
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

function siteKey(): string {
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  if (!key) return "";
  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "halo-speak.com" ||
      window.location.hostname === "www.halo-speak.com") &&
    isDummyTurnstileKey(key)
  ) {
    return "";
  }
  return key;
}

export function captchaEnabledInBrowser(): boolean {
  return Boolean(siteKey());
}

function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile needs a browser."));
  }
  if (window.turnstile) return Promise.resolve(window.turnstile);

  const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => {
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error("Turnstile failed to load."));
      });
      existing.addEventListener("error", () =>
        reject(new Error("Turnstile failed to load.")),
      );
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("Turnstile failed to load."));
    };
    script.onerror = () => reject(new Error("Turnstile failed to load."));
    document.head.appendChild(script);
  });
}

export function HaloCaptcha({
  onToken,
  resetId = 0,
}: {
  onToken: (token: string) => void;
  resetId?: number;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);
  const labelId = useId();
  const key = siteKey();

  useEffect(() => {
    if (!key) {
      onToken("");
      return;
    }

    let cancelled = false;
    const host = hostRef.current;
    if (!host) return;

    void loadTurnstile()
      .then((api) => {
        if (cancelled || !hostRef.current) return;
        if (widgetId.current) {
          api.remove(widgetId.current);
          widgetId.current = null;
        }
        hostRef.current.innerHTML = "";
        widgetId.current = api.render(hostRef.current, {
          sitekey: key,
          theme: "auto",
          callback: (token) => onToken(token),
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
      })
      .catch(() => {
        if (!cancelled) onToken("");
      });

    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        window.turnstile.remove(widgetId.current);
        widgetId.current = null;
      }
    };
  }, [key, onToken, resetId]);

  if (!key) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <p id={labelId} className="sr-only">
        Security check
      </p>
      <div ref={hostRef} aria-labelledby={labelId} />
    </div>
  );
}
