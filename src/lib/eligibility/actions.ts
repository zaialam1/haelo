"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  encodeEligibilityCookie,
  eligibilityCookieOptions,
  ELIGIBILITY_COOKIE,
} from "./cookie";
import { sendParentApprovalEmail, resolvePublicOrigin } from "./email";
import { readEligibilityCookie } from "./server";
import {
  clientIp,
  consumeRateLimit,
  RATE_LIMIT_MESSAGE,
} from "@/lib/security/rateLimit";

export type EligibilityActionResult =
  | {
      ok: true;
      status: string;
      ageBand?: string;
      practiceEligible: boolean;
    }
  | { ok: false; message: string };

function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    throw new Error("Halo is not configured.");
  }
  return createAnonClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function setTicketCookie(token: string, status: string, ageBand: string) {
  const encoded = encodeEligibilityCookie({ token, status, ageBand });
  if (!encoded) {
    throw new Error("Eligibility cookie is not configured.");
  }
  const store = await cookies();
  store.set(ELIGIBILITY_COOKIE, encoded, eligibilityCookieOptions());
}

export async function submitBirthScreenAction(input: {
  birthMonth: number;
  birthYear: number;
}): Promise<EligibilityActionResult> {
  const month = Number(input.birthMonth);
  const year = Number(input.birthYear);
  const screenAllowed = await consumeRateLimit({
    bucket: "eligibility_screen",
    subject: await clientIp(),
    limit: 20,
    windowSeconds: 60 * 60,
  });
  if (!screenAllowed) {
    return { ok: false, message: RATE_LIMIT_MESSAGE };
  }
  const existingTicket = await readEligibilityCookie();
  if (
    existingTicket?.status === "blocked_under_13" ||
    existingTicket?.status === "awaiting_parent"
  ) {
    return {
      ok: true,
      status: existingTicket.status,
      ageBand: existingTicket.ageBand,
      practiceEligible: false,
    };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data, error } = await supabase.rpc("screen_own_eligibility", {
      p_birth_year: year,
      p_birth_month: month,
    });
    if (error) {
      return { ok: false, message: "Could not save the age check. Try again." };
    }
    const payload = data as {
      ok?: boolean;
      error?: string;
      status?: string;
      age_band?: string;
      practice_eligible?: boolean;
    } | null;
    if (!payload?.ok) {
      return { ok: false, message: "Enter a valid month and year." };
    }
    return {
      ok: true,
      status: payload.status ?? "unverified",
      ageBand: payload.age_band,
      practiceEligible: Boolean(payload.practice_eligible),
    };
  }

  const anon = publicClient();
  const { data, error } = await anon.rpc("create_eligibility_ticket", {
    p_birth_year: year,
    p_birth_month: month,
  });
  if (error) {
    return { ok: false, message: "Could not save the age check. Try again." };
  }
  const payload = data as {
    ok?: boolean;
    token?: string;
    status?: string;
    age_band?: string;
    practice_eligible?: boolean;
  } | null;
  if (!payload?.ok || !payload.token || !payload.status || !payload.age_band) {
    return { ok: false, message: "Enter a valid month and year." };
  }

  await setTicketCookie(payload.token, payload.status, payload.age_band);
  return {
    ok: true,
    status: payload.status,
    ageBand: payload.age_band,
    practiceEligible: Boolean(payload.practice_eligible),
  };
}

const PARENT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function hashEligibilityToken(token: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("hash_eligibility_token", { token });
  if (error || typeof data !== "string" || !data) return null;
  return data;
}

function newParentToken(): string {
  return randomBytes(32).toString("hex");
}

async function issueParentConsentToken(input: {
  parentEmail: string;
  userId?: string;
  ticketToken?: string;
}): Promise<
  | { ok: true; parentToken: string; parentEmail: string }
  | { ok: false; message: string }
> {
  const email = input.parentEmail.trim().toLowerCase();
  if (!PARENT_EMAIL_RE.test(email)) {
    return { ok: false, message: "Enter a valid parent or guardian email." };
  }

  const parentToken = newParentToken();
  let digest: string | null = null;
  try {
    digest = await hashEligibilityToken(parentToken);
  } catch {
    return { ok: false, message: "Could not send the permission email." };
  }
  if (!digest) {
    return { ok: false, message: "Could not send the permission email." };
  }

  const admin = createAdminClient();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  if (input.userId) {
    const { data: profile } = await admin
      .from("profiles")
      .select("eligibility_status")
      .eq("id", input.userId)
      .maybeSingle();
    const status = profile?.eligibility_status as string | undefined;
    if (status !== "awaiting_parent") {
      return { ok: false, message: "Could not send the permission email." };
    }

    await admin
      .from("parental_consent_requests")
      .delete()
      .eq("user_id", input.userId)
      .is("approved_at", null);

    const { error } = await admin.from("parental_consent_requests").insert({
      user_id: input.userId,
      parent_email: email,
      token_hash: digest,
      expires_at: expiresAt,
    });
    if (error) {
      return { ok: false, message: "Could not send the permission email." };
    }
    return { ok: true, parentToken, parentEmail: email };
  }

  if (!input.ticketToken) {
    return { ok: false, message: "Start the age check again." };
  }

  const ticketDigest = await hashEligibilityToken(input.ticketToken);
  if (!ticketDigest) {
    return { ok: false, message: "Could not send the permission email." };
  }

  const { data: ticket } = await admin
    .from("eligibility_tickets")
    .select("id, status, expires_at")
    .eq("token_hash", ticketDigest)
    .maybeSingle();

  if (
    !ticket ||
    ticket.status !== "awaiting_parent" ||
    !ticket.expires_at ||
    Date.parse(String(ticket.expires_at)) <= Date.now()
  ) {
    return { ok: false, message: "Start the age check again." };
  }

  const { error } = await admin
    .from("eligibility_tickets")
    .update({
      parent_email: email,
      parent_token_hash: digest,
      parent_token_expires_at: expiresAt,
    })
    .eq("id", ticket.id);
  if (error) {
    return { ok: false, message: "Could not send the permission email." };
  }

  return { ok: true, parentToken, parentEmail: email };
}

export async function requestParentPermissionAction(input: {
  parentEmail: string;
  origin?: string | null;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const origin = resolvePublicOrigin(input.origin ?? null);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const parentAllowed = await consumeRateLimit({
    bucket: "parent_email",
    subject: user?.id || (await clientIp()),
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (!parentAllowed) {
    return { ok: false, message: RATE_LIMIT_MESSAGE };
  }

  const issued = user
    ? await issueParentConsentToken({
        parentEmail: input.parentEmail,
        userId: user.id,
      })
    : await issueParentConsentToken({
        parentEmail: input.parentEmail,
        ticketToken: (await readEligibilityCookie())?.token,
      });

  if (!issued.ok) return issued;

  const approveUrl = `${origin}/eligibility/approve?token=${encodeURIComponent(issued.parentToken)}`;
  const sent = await sendParentApprovalEmail({
    parentEmail: issued.parentEmail,
    approveUrl,
  });
  if (!sent.ok) {
    return { ok: false, message: sent.message };
  }
  return { ok: true };
}

export async function refreshEligibilityStatusAction(): Promise<EligibilityActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data } = await supabase.rpc("get_own_eligibility");
    const payload = data as {
      ok?: boolean;
      status?: string;
      age_band?: string;
      practice_eligible?: boolean;
    } | null;
    if (!payload?.ok) {
      return { ok: false, message: "Could not check eligibility." };
    }
    return {
      ok: true,
      status: payload.status ?? "unverified",
      ageBand: payload.age_band,
      practiceEligible: Boolean(payload.practice_eligible),
    };
  }

  const ticket = await readEligibilityCookie();
  if (!ticket?.token) {
    return {
      ok: true,
      status: "unverified",
      practiceEligible: false,
    };
  }
  const anon = publicClient();
  const { data } = await anon.rpc("get_eligibility_ticket", {
    p_token: ticket.token,
  });
  const payload = data as {
    ok?: boolean;
    status?: string;
    age_band?: string;
    practice_eligible?: boolean;
  } | null;
  if (!payload?.ok || !payload.status || !payload.age_band) {
    return { ok: false, message: "Start the age check again." };
  }
  await setTicketCookie(ticket.token, payload.status, payload.age_band);
  return {
    ok: true,
    status: payload.status,
    ageBand: payload.age_band,
    practiceEligible: Boolean(payload.practice_eligible),
  };
}

export async function inspectParentTokenAction(
  token: string,
): Promise<{ ok: true; alreadyApproved?: boolean } | { ok: false; error: "expired" | "invalid" }> {
  const inspectAllowed = await consumeRateLimit({
    bucket: "parent_inspect",
    subject: await clientIp(),
    limit: 20,
    windowSeconds: 60 * 60,
  });
  if (!inspectAllowed) {
    return { ok: false, error: "invalid" };
  }

  const anon = publicClient();
  const { data, error } = await anon.rpc("inspect_eligibility_parent_token", {
    p_parent_token: token,
  });
  if (error) {
    return { ok: false, error: "invalid" };
  }
  const payload = data as { ok?: boolean; error?: string; already_approved?: boolean } | null;
  if (!payload?.ok) {
    if (payload?.error === "expired") {
      return { ok: false, error: "expired" };
    }
    return { ok: false, error: "invalid" };
  }
  return { ok: true, alreadyApproved: Boolean(payload.already_approved) };
}

export async function approveParentTokenAction(
  token: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const anon = publicClient();
  const { data, error } = await anon.rpc("approve_eligibility_parent_token", {
    p_parent_token: token,
  });
  if (error) {
    return { ok: false, message: "Could not record permission." };
  }
  const payload = data as { ok?: boolean; error?: string } | null;
  if (!payload?.ok) {
    if (payload?.error === "expired") {
      return { ok: false, message: "This permission link has expired." };
    }
    return { ok: false, message: "This permission link is not valid." };
  }
  return { ok: true };
}

async function attachTicketForCurrentUser(): Promise<EligibilityActionResult> {
  const ticket = await readEligibilityCookie();
  if (!ticket?.token) {
    return { ok: false, message: "Start the age check again." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("attach_eligibility_ticket", {
    p_token: ticket.token,
  });
  if (error) {
    return { ok: false, message: "Could not attach the age check." };
  }
  const payload = data as {
    ok?: boolean;
    status?: string;
    age_band?: string;
    practice_eligible?: boolean;
  } | null;
  if (!payload?.ok) {
    return { ok: false, message: "Could not attach the age check." };
  }
  return {
    ok: true,
    status: payload.status ?? ticket.status,
    ageBand: payload.age_band,
    practiceEligible: Boolean(payload.practice_eligible),
  };
}

export async function attachEligibilityTicketAction(): Promise<EligibilityActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.is_anonymous) {
    return { ok: false, message: "Finish the age check before practicing." };
  }
  return attachTicketForCurrentUser();
}

/** Attach a pre-auth ticket after personal signup. Not used for later logins. */
export async function attachSignupEligibilityTicketAction(): Promise<EligibilityActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, message: "Finish the age check before creating an account." };
  }
  return attachTicketForCurrentUser();
}

export async function acceptRecordingDisclosureAction(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_recording_disclosure");
  if (error) {
    return { ok: false, message: "Could not save this notice." };
  }
  const payload = data as { ok?: boolean } | null;
  if (!payload?.ok) {
    return { ok: false, message: "Finish the age check first." };
  }
  return { ok: true };
}
