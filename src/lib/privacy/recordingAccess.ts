/**
 * Recording paths are stored as `{userId}/...`.
 * Playback and automated processing should refuse any other prefix.
 */
export function recordingPathBelongsToUser(
  storagePath: string | null | undefined,
  userId: string | null | undefined,
): boolean {
  const path = storagePath?.trim() ?? "";
  const owner = userId?.trim() ?? "";
  if (!path || !owner) return false;
  if (path.includes("..") || path.startsWith("/") || path.includes("\\")) {
    return false;
  }
  const folder = path.split("/")[0];
  return folder === owner;
}
