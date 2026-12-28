import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isPracticeEligibleStatus } from "@/lib/eligibility/age";
import {
  decodeEligibilityCookie,
  ELIGIBILITY_COOKIE,
} from "@/lib/eligibility/cookie";

export async function GET() {
  const store = await cookies();
  const payload = decodeEligibilityCookie(store.get(ELIGIBILITY_COOKIE)?.value);
  if (!payload || !isPracticeEligibleStatus(payload.status)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}
