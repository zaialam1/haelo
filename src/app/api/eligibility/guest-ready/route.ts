import { NextResponse } from "next/server";
import { ticketAllowsPractice } from "@/lib/eligibility/ticket";

export async function GET() {
  if (!(await ticketAllowsPractice())) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}
