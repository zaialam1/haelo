"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireHaloAdmin } from "./auth";

export async function listPendingProfessionalsAction() {
  const gate = await requireHaloAdmin();
  if (!gate.ok) return { ok: false as const, message: gate.message, rows: [] };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("professional_profiles")
    .select(
      "user_id, display_name, professional_type, organization_name, verification_status, created_at",
    )
    .eq("verification_status", "pending")
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    return { ok: false as const, message: "Could not load pending reviews.", rows: [] };
  }
  return { ok: true as const, rows: data ?? [] };
}

export async function setProfessionalVerificationAction(input: {
  userId: string;
  status: "verified" | "rejected";
}): Promise<{ ok: boolean; message?: string }> {
  const gate = await requireHaloAdmin();
  if (!gate.ok) return { ok: false, message: gate.message };

  const admin = createAdminClient();
  if (input.status === "verified") {
    const { data: profile } = await admin
      .from("profiles")
      .select("age_band, eligibility_status")
      .eq("id", input.userId)
      .maybeSingle();
    if (profile?.age_band !== "18_plus") {
      return {
        ok: false,
        message: "Professional accounts are for adults 18 and older.",
      };
    }
  }

  const { error } = await admin
    .from("professional_profiles")
    .update({
      verification_status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", input.userId);

  if (error) return { ok: false, message: "Could not update this review." };
  revalidatePath("/admin");
  return { ok: true };
}

export async function listOpenReportsAction() {
  const gate = await requireHaloAdmin();
  if (!gate.ok) return { ok: false as const, message: gate.message, rows: [] };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("reports")
    .select(
      "id, reporter_user_id, reported_user_id, object_type, reason, details, status, created_at",
    )
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    return { ok: false as const, message: "Could not load reports.", rows: [] };
  }
  return { ok: true as const, rows: data ?? [] };
}

export async function updateReportStatusAction(input: {
  reportId: string;
  status: "reviewed" | "resolved";
  note?: string;
}): Promise<{ ok: boolean; message?: string }> {
  const gate = await requireHaloAdmin();
  if (!gate.ok) return { ok: false, message: gate.message };

  const admin = createAdminClient();
  const { error } = await admin
    .from("reports")
    .update({
      status: input.status,
      reviewed_at: new Date().toISOString(),
      reviewer_note: input.note?.trim().slice(0, 500) || null,
    })
    .eq("id", input.reportId);

  if (error) return { ok: false, message: "Could not update this report." };
  revalidatePath("/admin");
  return { ok: true };
}
