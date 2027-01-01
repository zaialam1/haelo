import { createAdminClient } from "@/lib/supabase/admin";

export type AuthAccount = {
  id: string;
  email: string | null;
  confirmed: boolean;
  professional: boolean;
  metadata: Record<string, unknown>;
};

function mapUser(user: {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): AuthAccount {
  return {
    id: user.id,
    email: user.email?.trim().toLowerCase() || null,
    confirmed: Boolean(user.email_confirmed_at || user.confirmed_at),
    professional: user.user_metadata?.professional_signup === true,
    metadata: { ...(user.user_metadata ?? {}) },
  };
}

export async function findAuthUserById(
  userId: string,
): Promise<AuthAccount | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) return null;
  return mapUser(data.user);
}

export async function findAuthUserByEmail(
  email: string,
): Promise<AuthAccount | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) {
    try {
      const response = await fetch(
        `${url}/auth/v1/admin/users?email=${encodeURIComponent(normalized)}`,
        {
          headers: {
            Authorization: `Bearer ${key}`,
            apikey: key,
          },
          cache: "no-store",
        },
      );
      if (response.ok) {
        const payload = (await response.json()) as {
          users?: Array<{
            id: string;
            email?: string | null;
            email_confirmed_at?: string | null;
            confirmed_at?: string | null;
            user_metadata?: Record<string, unknown> | null;
          }>;
          id?: string;
          email?: string | null;
        };
        const users = Array.isArray(payload.users)
          ? payload.users
          : payload.id
            ? [
                {
                  id: payload.id,
                  email: payload.email,
                },
              ]
            : [];
        const match =
          users.find(
            (user) => user.email?.trim().toLowerCase() === normalized,
          ) ?? (users.length === 1 && users[0]?.id ? users[0] : undefined);
        if (match?.id) {
          const full = await findAuthUserById(match.id);
          if (full?.email === normalized) return full;
        }
      }
    } catch {
      // Fall through to paginated listing.
    }
  }

  const admin = createAdminClient();
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) return null;
    const match = data.users.find(
      (user) => user.email?.trim().toLowerCase() === normalized,
    );
    if (match) return mapUser(match);
    if (data.users.length < 1000) break;
  }
  return null;
}
