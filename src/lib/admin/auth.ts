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
