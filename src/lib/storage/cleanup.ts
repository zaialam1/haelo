import { SESSION_AUDIO_BUCKET } from "@/config/recording";

type StorageClient = {
  storage: {
    from: (bucket: string) => {
      list: (
        path: string,
        opts?: { limit?: number; offset?: number },
      ) => Promise<{
        data: Array<{ name: string; id: string | null }> | null;
        error: { message: string } | null;
      }>;
      remove: (
        paths: string[],
      ) => Promise<{ error: { message: string } | null }>;
    };
  };
};

const PAGE_SIZE = 100;

async function listAll(
  client: StorageClient,
  prefix: string,
): Promise<{ ok: true; paths: string[] } | { ok: false; message: string }> {
  const paths: string[] = [];
  let offset = 0;

  for (;;) {
    const { data, error } = await client.storage
      .from(SESSION_AUDIO_BUCKET)
      .list(prefix, { limit: PAGE_SIZE, offset });
    if (error) {
      return { ok: false, message: error.message || "Could not list audio files." };
    }
    const entries = data ?? [];
    for (const entry of entries) {
      if (!entry.name) continue;
      const childPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) {
        const nested = await listAll(client, childPath);
        if (!nested.ok) return nested;
        paths.push(...nested.paths);
      } else {
        paths.push(childPath);
      }
    }
    if (entries.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return { ok: true, paths };
}

/**
 * Recursively delete every object under `{userId}/`.
 * Paginates listings. Fails if listing or removal fails.
 */
export async function removeUserAudioFolder(
  client: StorageClient,
  userId: string,
): Promise<{ ok: true; removed: number } | { ok: false; message: string }> {
  const listed = await listAll(client, userId);
  if (!listed.ok) return listed;
  if (listed.paths.length === 0) return { ok: true, removed: 0 };

  for (let i = 0; i < listed.paths.length; i += PAGE_SIZE) {
    const chunk = listed.paths.slice(i, i + PAGE_SIZE);
    const { error } = await client.storage.from(SESSION_AUDIO_BUCKET).remove(chunk);
    if (error) {
      return {
        ok: false,
        message: error.message || "Could not delete stored recordings.",
      };
    }
  }

  const leftover = await listAll(client, userId);
  if (!leftover.ok) return leftover;
  if (leftover.paths.length > 0) {
    return {
      ok: false,
      message: "Some recordings could not be deleted.",
    };
  }

  return { ok: true, removed: listed.paths.length };
}

export async function removeStoragePaths(
  client: StorageClient,
  paths: string[],
): Promise<{ ok: true } | { ok: false; message: string }> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return { ok: true };

  for (let i = 0; i < unique.length; i += PAGE_SIZE) {
    const chunk = unique.slice(i, i + PAGE_SIZE);
    const { error } = await client.storage.from(SESSION_AUDIO_BUCKET).remove(chunk);
    if (error) {
      return {
        ok: false,
        message: error.message || "Could not delete stored recordings.",
      };
    }
  }
  return { ok: true };
}
