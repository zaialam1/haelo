/**
 * Content Security Policy for Halo.
 * Scripts use a per-request nonce. Styles keep unsafe-inline because the UI
 * relies on React style attributes.
 */

export function createCspNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

function posthogConnectSources(): string[] {
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
  const sources = [
    "https://us.i.posthog.com",
    "https://us.posthog.com",
    "https://us-assets.i.posthog.com",
    "https://eu.i.posthog.com",
    "https://eu.posthog.com",
    "https://eu-assets.i.posthog.com",
  ];
  if (host) {
    try {
      sources.push(new URL(host).origin);
    } catch {
      // Ignore a malformed analytics host.
    }
  }
  return sources;
}

export function buildContentSecurityPolicy(nonce: string): string {
  const isDev = process.env.NODE_ENV !== "production";
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    // Host fallback for browsers that ignore strict-dynamic.
    "https://challenges.cloudflare.com",
    isDev ? "'unsafe-eval'" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const connectSrc = [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://challenges.cloudflare.com",
    ...posthogConnectSources(),
    isDev ? "ws:" : "",
    isDev ? "wss:" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co https://challenges.cloudflare.com",
    "font-src 'self' data:",
    "media-src 'self' blob: https://*.supabase.co",
    `connect-src ${connectSrc}`,
    "frame-src https://challenges.cloudflare.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  return directives.join("; ");
}
