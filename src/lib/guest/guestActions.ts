"use server";

import { createClient } from "@/lib/supabase/server";
import { cookieAllowsPractice } from "@/lib/eligibility/server";
import { assertAuthAttemptAllowed } from "@/lib/auth/authGate";

export async function ensureGuestSessionAction(
  captchaToken?: string,
): Promise<{ ok: true; userId: string } | { ok: false; message: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && !user.is_anonymous) {
    return { ok: false, message: "registered_user" };
  }
  if (user?.is_anonymous) {
    return { ok: true, userId: user.id };
  }

  if (!(await cookieAllowsPractice())) {
    return { ok: false, message: "Finish the age check before trying Halo." };
  }

  const gate = await assertAuthAttemptAllowed({
    bucket: "guest_signin",
    limit: 20,
    windowSeconds: 60 * 60,
    captchaToken,
  });
  if (!gate.ok) {
    return { ok: false, message: gate.message };
  }

  const { data, error } = await supabase.auth.signInAnonymously({
    options: {
      captchaToken: captchaToken?.trim() || undefined,
    },
  });
  if (error || !data.user) {
    const raw = error?.message || "";
    if (/captcha/i.test(raw)) {
      return {
        ok: false,
        message: "Complete the check, then try again.",
      };
    }
    if (/signup rate limit|rate limit/i.test(raw)) {
      return {
        ok: false,
        message: "Too many tries. Wait a bit and try again.",
      };
    }
    return {
      ok: false,
      message:
        raw ||
        "Guest practice isn’t working right now. Try again, or create an account.",
    };
  }

  return { ok: true, userId: data.user.id };
}
