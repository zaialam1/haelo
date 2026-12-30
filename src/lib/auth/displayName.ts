/** Optional name or nickname. Only the account owner sees it. */
export const DISPLAY_NAME_MAX = 40;

export function cleanDisplayName(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, DISPLAY_NAME_MAX);
}
