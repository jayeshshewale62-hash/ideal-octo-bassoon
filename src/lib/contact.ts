/** Contact form: validation and storage (messages live in D1, read with `npm run messages`). */

export const CONTACT_TOPICS = {
  payment: "Payment or refund",
  report: "Report a savior or content",
  business: "Press or partnership",
  other: "Something else",
} as const;
export type ContactTopic = keyof typeof CONTACT_TOPICS;

export const CONTACT_LIMITS = { name: 60, email: 254, paymentId: 80, messageMin: 10, message: 2000 } as const;

/** A human needs a few seconds to fill the form in; bots post instantly. */
export const MIN_FILL_MS = 3000;

export interface ContactInput {
  name: string;
  email: string;
  topic: ContactTopic;
  paymentId: string;
  message: string;
}

export type ContactResult =
  | { ok: true; data: ContactInput }
  | { ok: false; error: string; field?: keyof ContactInput }
  | { ok: false; spam: true };

const STRIP = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩]/g;

/** Single-line text: strip control / bidi characters, collapse whitespace. */
const line = (v: FormDataEntryValue | null, max: number) =>
  (typeof v === "string" ? v : "").normalize("NFKC").replace(STRIP, "").replace(/\s+/g, " ").trim().slice(0, max);

/** Multi-line text: keep line breaks (max two in a row), strip everything else unsafe. */
const block = (v: FormDataEntryValue | null, max: number) =>
  (typeof v === "string" ? v : "")
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(STRIP, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseContactForm(form: FormData, now = Date.now()): ContactResult {
  // Honeypot (hidden from people) and fill-time check: treat as spam, but answer like a success.
  if (line(form.get("website"), 200)) return { ok: false, spam: true };
  const started = Number(form.get("t"));
  if (!Number.isFinite(started) || now - started < MIN_FILL_MS) return { ok: false, spam: true };

  const name = line(form.get("name"), CONTACT_LIMITS.name);
  const email = line(form.get("email"), CONTACT_LIMITS.email).toLowerCase();
  const topicRaw = line(form.get("topic"), 20);
  const paymentId = line(form.get("paymentId"), CONTACT_LIMITS.paymentId);
  const message = block(form.get("message"), CONTACT_LIMITS.message);

  if (!name) return { ok: false, field: "name", error: "Please tell us your name." };
  if (!EMAIL.test(email)) return { ok: false, field: "email", error: "Please enter a valid email address so we can reply." };
  if (!(topicRaw in CONTACT_TOPICS)) return { ok: false, field: "topic", error: "Please choose a topic." };
  if (message.length < CONTACT_LIMITS.messageMin)
    return { ok: false, field: "message", error: `Please write at least ${CONTACT_LIMITS.messageMin} characters.` };

  return { ok: true, data: { name, email, topic: topicRaw as ContactTopic, paymentId, message } };
}

export async function saveContactMessage(db: D1Database, m: ContactInput, now = Date.now()): Promise<void> {
  await db
    .prepare(
      `INSERT INTO contact_messages (id, created_at_ms, name, email, topic, payment_id, message)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
    )
    .bind(crypto.randomUUID(), now, m.name, m.email, m.topic, m.paymentId, m.message)
    .run();
}
