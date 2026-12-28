import type { Metadata } from "next";
import { AuthConfirmedClient } from "@/components/auth/AuthConfirmedClient";
import { safeNextPath } from "@/lib/auth/paths";
import { resolvePostAuthPathAction } from "@/lib/auth/postAuth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Email confirmed | Halo",
  description: "Your Halo email is confirmed.",
};

export default async function AuthConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    redirect("/login");
  }

  if (!user.email_confirmed_at && !user.confirmed_at) {
    redirect("/login");
  }

  const next = await resolvePostAuthPathAction(
    safeNextPath(params.next, "/home"),
    "/home",
  );

  return <AuthConfirmedClient nextPath={next} />;
}
