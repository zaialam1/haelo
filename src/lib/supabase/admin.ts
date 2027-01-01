import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client for privileged server-only operations (e.g. account deletion).
 * Never import this into Client Components.
 * Do not use this client to play, list, or display users' recordings,
 * transcripts, or personal reflections in administrator tools.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Halo could not finish a server reward update.");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
