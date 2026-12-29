/**
 * Origin used in emails and other off-site links.
 * Prefer NEXT_PUBLIC_SITE_URL. Never trust an arbitrary client host.
 */
export function resolveTrustedOrigin(clientOrigin?: string | null): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;

  if (clientOrigin) {
    try {
      const url = new URL(clientOrigin);
      const host = url.hostname;
      if (host === "localhost" || host === "127.0.0.1") return url.origin;
      if (host === "halo-speak.com" || host === "www.halo-speak.com") {
        return url.origin;
      }
    } catch {
      // fall through
    }
  }

  return "https://www.halo-speak.com";
}
