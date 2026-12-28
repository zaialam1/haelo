"use server";

import { cookies } from "next/headers";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  encodeEligibilityCookie,
  eligibilityCookieOptions,
  ELIGIBILITY_COOKIE,
} from "./cookie";
import { sendParentApprovalEmail, resolvePublicOrigin } from "./email";
import { readEligibilityCookie } from "./server";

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

export async function requestParentPermissionAction(input: {
  parentEmail: string;
  origin?: string | null;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const email = input.parentEmail.trim().toLowerCase();
  const origin = resolvePublicOrigin(input.origin ?? null);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let parentToken: string | null = null;
  let parentEmail = email;

  if (user) {
    const { data, error } = await supabase.rpc("request_own_parental_consent", {
      p_parent_email: email,
    });
    if (error) {
      return { ok: false, message: "Could not send the permission email." };
    }
    const payload = data as {
      ok?: boolean;
      token?: string;
      parent_email?: string;
      error?: string;
    } | null;
    if (!payload?.ok || !payload.token) {
      return {
        ok: false,
        message:
          payload?.error === "invalid_email"
            ? "Enter a valid parent or guardian email."
            : "Could not send the permission email.",
      };
    }
    parentToken = payload.token;
    parentEmail = payload.parent_email ?? email;
  } else {
    const ticket = await readEligibilityCookie();
    if (!ticket?.token) {
      return { ok: false, message: "Start the age check again." };
    }
    const anon = publicClient();
    const { data, error } = await anon.rpc("request_ticket_parental_consent", {
      p_token: ticket.token,
      p_parent_email: email,
    });
    if (error) {
      return { ok: false, message: "Could not send the permission email." };
    }
    const payload = data as {
      ok?: boolean;
      parent_token?: string;
      parent_email?: string;
      error?: string;
    } | null;
    if (!payload?.ok || !payload.parent_token) {
      return {
        ok: false,
        message:
          payload?.error === "invalid_email"
            ? "Enter a valid parent or guardian email."
            : "Could not send the permission email.",
      };
    }
    parentToken = payload.parent_token;
    parentEmail = payload.parent_email ?? email;
  }

  const approveUrl = `${origin}/eligibility/approve?token=${encodeURIComponent(parentToken)}`;
  const sent = await sendParentApprovalEmail({
    parentEmail,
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
