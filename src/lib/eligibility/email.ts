import { sendTransactionalEmail } from "@/lib/email/resend";

export function resolvePublicOrigin(clientOrigin?: string | null): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  if (clientOrigin) {
    try {
      return new URL(clientOrigin).origin;
    } catch {
      // fall through
    }
  }
  return "https://www.halo-speak.com";
}

export async function sendParentApprovalEmail(input: {
  parentEmail: string;
  approveUrl: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const subject = "Permission request for Halo";
  const text = [
    "A young person asked for permission to use Halo, a free platform that helps teens and young adults build confidence and self-expression.",
    "",
    "Halo is not therapy, diagnosis, or emergency care.",
    "",
    `If you are their parent or guardian and you agree, open this link: ${input.approveUrl}`,
    "",
    "If you did not expect this, you can ignore this email.",
  ].join("\n");
  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #333;">
      <p>A young person asked for permission to use Halo, a free platform that helps teens and young adults build confidence and self-expression.</p>
      <p>Halo is not therapy, diagnosis, or emergency care.</p>
      <p style="margin: 24px 0;">
        <a href="${input.approveUrl}"
           style="display:inline-block;background:#5B4B8A;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;">
          Review permission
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
