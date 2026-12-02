import type { EmailMessage } from "@/services/email";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * "Your trial / subscription ends soon" email to a clinic admin, 48 and 24
 * hours before the clinic becomes read-only: when, what read-only means, and
 * how to renew. Inline styles and a table layout, because email clients
 * ignore stylesheets.
 */
export function subscriptionEndingEmail({
  to,
  firstName,
  clinicName,
  trial,
  hours,
  endsOn,
  readOnlyOn,
  supportEmail,
}: {
  to: string;
  firstName: string;
  clinicName: string;
  /** A free trial (else a paid subscription) */
  trial: boolean;
  /** 48 or 24: hours left at most */
  hours: number;
  /** The last covered day, formatted ("2 December 2026") */
  endsOn: string;
  /** The first read-only day, formatted */
  readOnlyOn: string;
  supportEmail: string;
}): EmailMessage {
  const what = trial ? "free trial" : "subscription";
  const when = hours <= 24 ? "within 24 hours" : `in ${hours / 24} days`;
  const subject = `Your BienSync ${what} ends ${when}`;
  const intro = `The BienSync ${what} of ${clinicName} ends on ${endsOn}.`;
  const lock =
    `From ${readOnlyOn}, BienSync becomes read-only for your clinic: everyone can still sign in, view and download ` +
    "everything, but nothing can be added, changed or deleted.";
  const ask = trial ? "To keep using BienSync" : "To renew it";
  const keep = "Nothing is lost: renewing unlocks everything at once.";
  const mailto = `mailto:${supportEmail}?subject=${encodeURIComponent(`${trial ? "Subscribe" : "Renew"}: ${clinicName}`)}`;

  const text = [
    `Hi ${firstName},`,
    "",
    intro,
    lock,
    "",
    `${ask}, contact BienSync at ${supportEmail}.`,
    keep,
    "",
    "BienSync",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f1f5f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f8;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;">
            <tr>
              <td style="padding:28px 32px 0 32px;font-size:20px;font-weight:800;letter-spacing:-0.02em;">
                Bien<span style="color:#2662f0;">Sync</span>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 0 32px;font-size:15px;line-height:1.6;">
                <p style="margin:0 0 12px 0;">Hi ${escapeHtml(firstName)},</p>
                <p style="margin:0 0 12px 0;"><strong>${escapeHtml(intro)}</strong></p>
                <p style="margin:0 0 20px 0;">${escapeHtml(lock)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px;">
                <a href="${escapeHtml(mailto)}" style="display:inline-block;background:#2662f0;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:6px;">Contact BienSync</a>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 28px 32px;font-size:13px;line-height:1.6;color:#64748b;">
                <p style="margin:0 0 8px 0;">${escapeHtml(ask)}, write to <a href="mailto:${escapeHtml(supportEmail)}" style="color:#2662f0;">${escapeHtml(supportEmail)}</a>.</p>
                <p style="margin:0;">${escapeHtml(keep)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { to, subject, html, text };
}
