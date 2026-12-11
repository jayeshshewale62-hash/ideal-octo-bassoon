import type { APIRoute } from "astro";
import { getConfig, json } from "@/lib/config";
import { waitUntil } from "@/lib/http";
import { notifyNewReport } from "@/lib/notify";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { countOpenReports, createReport, getTarget, isId, isReason, isTargetType, REPORT_REASONS } from "@/lib/reports";

/** Community report of a listing (savior or battle-log entry). See /moderation. */
export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  const ip = clientIp(request);
  if (!rateLimit(`report:${ip}`, 6, 10 * 60_000))
    return json({ error: "Too many reports from you just now. Please try again in a few minutes." }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid request." }, { status: 400 });
  }
  const { targetType, targetId, reason } = body;
  if (!isTargetType(targetType) || !isId(targetId) || !isReason(reason))
    return json({ error: "Please choose a reason." }, { status: 400 });
  if (cfg.demo || !cfg.db) return json({ ok: true, demo: true });

  // Counting the same person reporting the same listing again doesn't help review: thank them, store once a day.
  if (!rateLimit(`report:${ip}:${targetType}:${targetId}`, 1, 24 * 60 * 60_000)) return json({ ok: true });

  try {
    const target = await getTarget(cfg.db, targetType, targetId);
    if (!target) return json({ error: "That listing no longer exists." }, { status: 404 });
    if (target.hidden) return json({ ok: true });
    await createReport(cfg.db, targetType, targetId, reason);
    const env = (locals.runtime?.env ?? {}) as Env;
    waitUntil(
      locals,
      countOpenReports(cfg.db).then((openCount) =>
        notifyNewReport(
          env,
          { targetType, targetLabel: `@${target.handle} (${target.name})`, reasonLabel: REPORT_REASONS[reason], openCount },
          cfg.appUrl,
        ),
      ),
    );
    return json({ ok: true });
  } catch (err) {
    console.error("[report]", err);
    return json({ error: "Couldn't send your report. Please try again, or use the contact page." }, { status: 500 });
  }
};
