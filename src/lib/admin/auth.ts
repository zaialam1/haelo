import { createClient } from "@/lib/supabase/server";

export function adminEmails(): string[] {
  const raw =
    process.env.HALO_ADMIN_EMAILS?.trim() ||
    process.env.HALO_OWNER_EMAIL?.trim() ||
    "";
  return raw
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

/** Owner-only pages. Prefers HALO_OWNER_EMAIL, then the admin allowlist. */
export function ownerEmails(): string[] {
  const owner = process.env.HALO_OWNER_EMAIL?.trim().toLowerCase() ?? "";
  if (owner) return [owner];
  return adminEmails();
}

export async function requireHaloAdmin(): Promise<
  | { ok: true; email: string; userId: string }
  | { ok: false; message: string }
> {
  const allowed = adminEmails();
  if (allowed.length === 0) {
    return { ok: false, message: "Owner review is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  const confirmed = Boolean(user?.email_confirmed_at || user?.confirmed_at);
  if (!user || !email || !confirmed || !allowed.includes(email)) {
    return { ok: false, message: "Not allowed." };
  }
  return { ok: true, email, userId: user.id };
}

export async function requireHaloOwner(): Promise<
  | { ok: true; email: string; userId: string }
  | { ok: false; message: string }
> {
  const allowed = ownerEmails();
  if (allowed.length === 0) {
    return { ok: false, message: "Owner review is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email?.trim().toLowerCase() ?? "";
  const confirmed = Boolean(user?.email_confirmed_at || user?.confirmed_at);
  if (!user || !email || !confirmed || !allowed.includes(email)) {
    return { ok: false, message: "Not allowed." };
  }
  return { ok: true, email, userId: user.id };
}
