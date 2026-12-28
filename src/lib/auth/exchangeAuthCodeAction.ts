"use server";

import { createClient } from "@/lib/supabase/server";

function isConfirmedUser(user: {
  is_anonymous?: boolean;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
} | null) {
  if (!user || user.is_anonymous) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

/**
 * Exchange a PKCE auth code on the server so confirmation cookies are set
 * even if the client callback remounts or a second request reuses the code.
 */
export async function exchangeAuthCodeAction(
  code: string,
): Promise<{ ok: boolean }> {
  const trimmed = code.trim();
  if (!trimmed) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(trimmed);
  if (!error) return { ok: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { ok: isConfirmedUser(user) };
}
