/** Only allow same-origin relative redirects. */
export function safeNextPath(
  path: string | null | undefined,
  fallback = "/home",
): string {
  if (!path) return fallback;
  const trimmed = path.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }

  try {
    const resolved = new URL(trimmed, "https://halo.invalid");
    if (resolved.origin !== "https://halo.invalid") return fallback;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
