import type { Metadata } from "next";
import { ConfirmSignupContinue } from "@/components/auth/ConfirmSignupContinue";
import { safeNextPath } from "@/lib/auth/paths";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Confirming email | Halo",
  description: "Confirming your Halo email.",
};

export default async function ConfirmSignupCompletePage({
  searchParams,
}: {
  searchParams: Promise<{
    token_hash?: string;
    type?: string;
    next?: string;
  }>;
}) {
  const params = await searchParams;
  const tokenHash = params.token_hash?.trim() || "";
  const type = params.type?.trim() || "signup";
  const next = safeNextPath(params.next, "/home");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (
    user &&
    !user.is_anonymous &&
    (user.email_confirmed_at || user.confirmed_at)
  ) {
    redirect(`/auth/confirmed?next=${encodeURIComponent(next)}`);
  }

  if (!tokenHash) {
    redirect("/auth/confirmed?status=login");
  }

  return <ConfirmSignupContinue tokenHash={tokenHash} type={type} next={next} />;
}
