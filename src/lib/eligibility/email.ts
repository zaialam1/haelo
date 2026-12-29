import { sendTransactionalEmail } from "@/lib/email/resend";
import { resolveTrustedOrigin } from "@/lib/auth/publicOrigin";

export function resolvePublicOrigin(clientOrigin?: string | null): string {
  return resolveTrustedOrigin(clientOrigin);
}

export async function sendParentApprovalEmail(input: {
  parentEmail: string;
  approveUrl: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const subject = "Permission request for Halo";
  const text = [
    "A young person asked for permission to use Halo, a free platform that helps teens and young adults build confidence and self-expression.",
    "",
    "On Halo, they answer questions out loud and get feedback on what they said.",
    "",
    "Halo asks for a parent or guardian’s permission before anyone aged 13 to 17 can start. This way, you know what Halo is and can decide whether it’s right for them.",
    "",
    "Halo is not therapy, diagnosis, or emergency care.",
    "",
    "If you are their parent or guardian and you agree, select Approve. Then select Confirm permission on the page that opens. Permission isn’t given until you confirm.",
    "",
    `Approve: ${input.approveUrl}`,
    "",
    "If you did not expect this, you can ignore this email.",
  ].join("\n");
  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #333;">
      <p>A young person asked for permission to use Halo, a free platform that helps teens and young adults build confidence and self-expression.</p>
      <p>On Halo, they answer questions out loud and get feedback on what they said.</p>
      <p>Halo asks for a parent or guardian’s permission before anyone aged 13 to 17 can start. This way, you know what Halo is and can decide whether it’s right for them.</p>
      <p>Halo is not therapy, diagnosis, or emergency care.</p>
      <p>If you are their parent or guardian and you agree, select Approve. Then select Confirm permission on the page that opens. Permission isn’t given until you confirm.</p>
      <p style="margin: 24px 0;">
        <a href="${input.approveUrl}"
           style="display:inline-block;background:#5B4B8A;color:#fff;text-decoration:none;padding:12px 28px;border-radius:999px;font-weight:600;">
          Approve
        </a>
      </p>
      <p style="color:#6b6259;font-size:14px;">If you did not expect this, you can ignore this email.</p>
    </div>
  `.trim();

  return sendTransactionalEmail({
    to: input.parentEmail,
    subject,
    html,
    text,
  });
}
