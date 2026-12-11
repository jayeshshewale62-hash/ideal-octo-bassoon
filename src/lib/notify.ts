/**
 * Email alert for new contact-form messages, sent through Resend (https://resend.com).
 * Off until RESEND_API_KEY and CONTACT_NOTIFY_TO are set as Pages secrets. Never throws:
 * the message is already saved in D1, so a failed alert only loses the email, not the message.
 */
import { CONTACT_TOPICS, type ContactInput } from "./contact";

// Resend's shared test sender: delivers only to the email address of the Resend account owner,
// with no domain setup. Set CONTACT_NOTIFY_FROM once dontletitdie.online is verified in Resend.
const DEFAULT_FROM = "dontletitdie.online <onboarding@resend.dev>";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
/** Header-safe single line. */
const oneLine = (s: string, max: number) => s.replace(/[\r\n\t]+/g, " ").trim().slice(0, max);

export interface NotifyEnv {
  RESEND_API_KEY?: string;
  CONTACT_NOTIFY_TO?: string;
  CONTACT_NOTIFY_FROM?: string;
  RESEND_API_BASE?: string;
}

export function buildContactEmail(m: ContactInput, appUrl: string, receivedAt = new Date()) {
  const topic = CONTACT_TOPICS[m.topic];
  const subject = oneLine(`New message: ${topic} from ${m.name}`, 150);
  const when = receivedAt.toUTCString();
  const text = [
    `New contact form message on ${appUrl.replace(/^https?:\/\//, "")}`,
    "",
    `From:    ${m.name} <${m.email}>`,
    `Topic:   ${topic}`,
    m.paymentId ? `Payment: ${m.paymentId}` : null,
    `Sent:    ${when}`,
    "",
    m.message,
    "",
    "Reply to this email to answer them directly.",
    "Mark as read: npm run messages -- --mark-read",
  ]
    .filter((l) => l !== null)
    .join("\n");
  const row = (k: string, v: string) =>
    `<tr><td style="padding:2px 12px 2px 0;color:#64748b">${k}</td><td style="padding:2px 0">${v}</td></tr>`;
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.5;color:#0f172a">
<p style="margin:0 0 12px;color:#475569">New contact form message on ${esc(appUrl.replace(/^https?:\/\//, ""))}</p>
<table style="border-collapse:collapse;margin:0 0 16px">
${row("From", `${esc(m.name)} &lt;<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>&gt;`)}
${row("Topic", esc(topic))}
${m.paymentId ? row("Payment", `<code>${esc(m.paymentId)}</code>`) : ""}
${row("Sent", esc(when))}
</table>
<div style="white-space:pre-wrap;padding:12px 14px;background:#f1f5f9;border-radius:8px">${esc(m.message)}</div>
<p style="margin:16px 0 0;color:#64748b;font-size:13px">Reply to this email to answer them directly.</p>
</div>`;
  return { subject, text, html };
}

/** Sends one alert email to CONTACT_NOTIFY_TO through Resend. Never throws; returns false if not configured or failed. */
async function sendAlert(
  env: NotifyEnv,
  mail: { subject: string; text: string; html?: string; replyTo?: string },
): Promise<boolean> {
  const key = env.RESEND_API_KEY?.trim();
  const to = env.CONTACT_NOTIFY_TO?.split(",").map((s) => s.trim()).filter(Boolean);
  if (!key || !to?.length) return false;
  try {
    const res = await fetch(`${(env.RESEND_API_BASE || "https://api.resend.com").replace(/\/+$/, "")}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.CONTACT_NOTIFY_FROM?.trim() || DEFAULT_FROM,
        to,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        subject: mail.subject,
        text: mail.text,
        ...(mail.html ? { html: mail.html } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error("[notify] Resend error", res.status, (await res.text().catch(() => "")).slice(0, 300));
      return false;
    }
    return true;
  } catch (err) {
    console.error("[notify] failed", err);
    return false;
  }
}

export async function notifyNewContactMessage(env: NotifyEnv, m: ContactInput, appUrl: string): Promise<boolean> {
  const { subject, text, html } = buildContactEmail(m, appUrl);
  return sendAlert(env, { subject, text, html, replyTo: m.email });
}

/** Alert for a new community report, so it can be reviewed within the 24-hour window. */
export async function notifyNewReport(
  env: NotifyEnv,
  r: { targetType: string; targetLabel: string; reasonLabel: string; openCount: number },
  appUrl: string,
): Promise<boolean> {
  const label = r.targetLabel.replace(/[\r\n]+/g, " ").slice(0, 80);
  return sendAlert(env, {
    subject: `Report: ${r.reasonLabel} on ${label}`,
    text: [
      `A listing was reported on dontletitdie.online.`,
      ``,
      `Listing: ${label} (${r.targetType === "event" ? "battle log entry" : "savior"})`,
      `Reason: ${r.reasonLabel}`,
      `Open reports now: ${r.openCount}`,
      ``,
      `Review it within 24 hours: ${appUrl}/admin/moderation`,
    ].join("\n"),
  });
}
