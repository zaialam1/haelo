import type { Metadata } from "next";
import { HaloLogo } from "@/components/branding/HaloLogo";
import {
  approveParentTokenAction,
  inspectParentTokenAction,
} from "@/lib/eligibility/actions";

export const metadata: Metadata = {
  title: "Permission | Halo",
};

type PageProps = {
  searchParams: Promise<{ token?: string; done?: string; error?: string }>;
};

export default async function EligibilityApprovePage({ searchParams }: PageProps) {
  const { token, done, error } = await searchParams;
  const trimmed = token?.trim() || "";

  if (done === "1") {
    return (
      <ApproveShell
        title="Permission saved"
        body="You can close this page. The young person can tap Check approval status in the browser where they started."
      />
    );
  }

  if (error) {
    return (
      <ApproveShell
        title="Couldn’t save permission"
        body={
          error === "expired"
            ? "This permission link has expired."
            : "This permission link is not valid."
        }
      />
    );
  }

  if (!trimmed) {
    return (
      <ApproveShell
        title="Couldn’t save permission"
        body="This permission link is not valid."
      />
    );
  }

  const inspection = await inspectParentTokenAction(trimmed);
  if (!inspection.ok) {
    return (
      <ApproveShell
        title="Couldn’t save permission"
        body={
          inspection.error === "expired"
            ? "This permission link has expired."
            : "This permission link is not valid."
        }
      />
    );
  }

  if (inspection.alreadyApproved) {
    return (
      <ApproveShell
        title="Permission saved"
        body="You can close this page. The young person can tap Check approval status in the browser where they started."
      />
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 py-16 sm:px-8">
      <HaloLogo href="/" size="md" />
      <h1
        className="mt-8 font-[family-name:var(--font-fraunces)] text-3xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        Review this request
      </h1>
      <p
        className="mt-4 text-[1.0625rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        A young person asked for permission to use Halo, a free platform that
        helps teens and young adults build confidence and self-expression. They
        answer questions out loud and get feedback on what they said.
      </p>
      <p
        className="mt-4 text-[1.0625rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        Halo needs a parent or guardian’s permission for anyone aged 13 to 17.
        If you are their parent or guardian and you agree, confirm below.
      </p>
      <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
        Halo is not therapy, diagnosis, or emergency care.{" "}
        <a href="/privacy" className="font-semibold text-[var(--violet)] underline">Privacy Policy</a>
        {" · "}
        <a href="/terms" className="font-semibold text-[var(--violet)] underline">Terms</a>
      </p>
      <form action={confirmParentPermission} className="mt-8">
        <input type="hidden" name="token" value={trimmed} />
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--on-violet)] shadow-[0_10px_28px_color-mix(in_srgb,var(--violet)_30%,transparent)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          Confirm permission
        </button>
      </form>
    </main>
  );
}

async function confirmParentPermission(formData: FormData) {
  "use server";
  const { redirect } = await import("next/navigation");
  const token = String(formData.get("token") || "").trim();
  const result = await approveParentTokenAction(token);
  if (result.ok) {
    redirect("/eligibility/approve?done=1");
  }
  const expired = !result.ok && result.message.toLowerCase().includes("expired");
  redirect(`/eligibility/approve?error=${expired ? "expired" : "invalid"}`);
}

function ApproveShell({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 py-16 sm:px-8">
      <HaloLogo href="/" size="md" />
      <h1
        className="mt-8 font-[family-name:var(--font-fraunces)] text-3xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        {title}
      </h1>
      <p
        className="mt-4 text-[1.0625rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        {body}
      </p>
    </main>
  );
}
