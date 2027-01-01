import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth/paths";
import {
  PASSWORD_UPDATE_PATH,
  isPasswordRecoveryNext,
} from "@/lib/auth/passwordReset";
import { createClient } from "@/lib/supabase/server";

function confirmedRedirect(request: NextRequest, next: string) {
  const redirectTo = request.nextUrl.clone();
  redirectTo.pathname = "/auth/confirmed";
  redirectTo.search = "";
  redirectTo.searchParams.set("next", next);
  return NextResponse.redirect(redirectTo);
}

async function existingConfirmedUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return null;
  if (!user.email_confirmed_at && !user.confirmed_at) return null;
  return user;
}

/**
 * Token-hash email links land here.
 * Recovery and signup tokens are not verified on GET, so email scanners
 * that prefetch URLs cannot burn the one-time token.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const uid = searchParams.get("uid");
  const token = searchParams.get("token");
  const isRecovery =
    type === "recovery" || isPasswordRecoveryNext(searchParams.get("next"));
  const next = safeNextPath(
    searchParams.get("next"),
    isRecovery ? PASSWORD_UPDATE_PATH : "/home",
  );

  const existing = await existingConfirmedUser();
  if (existing && !isRecovery) {
    return confirmedRedirect(request, next);
  }

  if (isRecovery && token_hash) {
    const recover = request.nextUrl.clone();
    recover.pathname = "/auth/recover";
    recover.search = "";
    recover.searchParams.set("token_hash", token_hash);
    recover.searchParams.set("type", "recovery");
    recover.searchParams.set("next", next);
    return NextResponse.redirect(recover);
  }

  if (uid && token) {
    const complete = request.nextUrl.clone();
    complete.pathname = "/auth/confirm/complete";
    complete.search = "";
    complete.searchParams.set("uid", uid);
    complete.searchParams.set("token", token);
    complete.searchParams.set("next", next);
    return NextResponse.redirect(complete);
  }

  if (token_hash && type) {
    const complete = request.nextUrl.clone();
    complete.pathname = "/auth/confirm/complete";
    complete.search = "";
    complete.searchParams.set("token_hash", token_hash);
    complete.searchParams.set("type", type);
    complete.searchParams.set("next", next);
    return NextResponse.redirect(complete);
  }

  if (existing) {
    return confirmedRedirect(request, next);
  }

  const redirectTo = request.nextUrl.clone();
  if (isRecovery) {
    redirectTo.pathname = "/auth/error";
    redirectTo.search = "";
    redirectTo.searchParams.set("reason", "recovery");
    return NextResponse.redirect(redirectTo);
  }
  redirectTo.pathname = "/auth/error";
  redirectTo.search = "";
  redirectTo.searchParams.set("reason", "confirm");
  return NextResponse.redirect(redirectTo);
}
