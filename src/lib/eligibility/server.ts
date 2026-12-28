import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  isPracticeEligibleStatus,
  type EligibilityStatus,
} from "./age";
import {
  decodeEligibilityCookie,
  ELIGIBILITY_COOKIE,
} from "./cookie";

export type OwnEligibility = {
  status: EligibilityStatus | string;
  ageBand: string | null;
  practiceEligible: boolean;
  recordingDisclosureAccepted: boolean;
  adult: boolean;
  pendingParentEmail: string | null;
};

export async function getOwnEligibility(): Promise<OwnEligibility | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase.rpc("get_own_eligibility");
  if (error || !data) return null;
  const payload = data as {
    ok?: boolean;
    status?: string;
    age_band?: string | null;
    practice_eligible?: boolean;
    recording_disclosure_accepted?: boolean;
    adult?: boolean;
    pending_parent_email?: string | null;
  };
  if (!payload.ok) return null;
  return {
    status: payload.status ?? "unverified",
    ageBand: payload.age_band ?? null,
    practiceEligible: Boolean(payload.practice_eligible),
    recordingDisclosureAccepted: Boolean(payload.recording_disclosure_accepted),
    adult: Boolean(payload.adult),
    pendingParentEmail: payload.pending_parent_email ?? null,
  };
}

export async function requirePracticeEligible(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  const eligibility = await getOwnEligibility();
  if (!eligibility?.practiceEligible) {
    return {
      ok: false,
      message: "Finish the age check before practicing.",
    };
  }
  return { ok: true };
}

export async function requireRecordingAllowed(): Promise<
  { ok: true } | { ok: false; message: string }
> {
  const eligibility = await getOwnEligibility();
  if (!eligibility?.practiceEligible) {
    return {
      ok: false,
      message: "Finish the age check before practicing.",
    };
  }
  if (!eligibility.recordingDisclosureAccepted) {
    return {
      ok: false,
      message: "Read the recording notice before you record.",
    };
  }
  return { ok: true };
}

export async function readEligibilityCookie() {
  const store = await cookies();
  return decodeEligibilityCookie(store.get(ELIGIBILITY_COOKIE)?.value);
}

export async function cookieAllowsPractice(): Promise<boolean> {
  const payload = await readEligibilityCookie();
  return Boolean(payload && isPracticeEligibleStatus(payload.status));
}
