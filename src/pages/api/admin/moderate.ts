import type { APIRoute } from "astro";
import { adminSecret, isAdmin, sameOrigin } from "@/lib/admin";
import { getConfig, json } from "@/lib/config";
import { dismissReports, getTarget, isId, isTargetType, setHidden } from "@/lib/reports";

/**
 * Admin moderation actions: hide, unhide, or dismiss reports on a listing.
 * Accepts the admin page's form posts (answers with a redirect back) or JSON with
 * "Authorization: Bearer <ADMIN_MODERATION_SECRET>" (answers with JSON).
 *   curl -X POST https://dontletitdie.online/api/admin/moderate -H "Authorization: Bearer $SECRET" \
 *        -H "Content-Type: application/json" -d '{"action":"hide","targetType":"savior","targetId":"…"}'
 */
export const POST: APIRoute = async ({ locals, request }) => {
  const cfg = getConfig(locals);
  const isForm = (request.headers.get("content-type") ?? "").includes("form");
  const reply = (status: number, msg: string, q = "") =>
    isForm
      ? new Response(null, { status: 303, headers: { Location: `/admin/moderation${q}`, "Cache-Control": "no-store" } })
      : json(status < 400 ? { ok: true, message: msg } : { error: msg }, { status });

  if (!(await isAdmin(request, adminSecret(locals)))) return reply(401, "Not signed in.", "?error=auth");
  if (!sameOrigin(request)) return reply(403, "Cross-site request refused.", "?error=origin");
  if (!cfg.db) return reply(503, "Database unavailable.", "?error=db");

  let input: Record<string, unknown>;
  try {
    input = isForm ? Object.fromEntries((await request.formData()).entries()) : ((await request.json()) as Record<string, unknown>);
  } catch {
    return reply(400, "Invalid request.", "?error=bad");
  }
  const { action, targetType, targetId } = input;
  if (!isTargetType(targetType) || !isId(targetId) || !["hide", "unhide", "dismiss"].includes(String(action)))
    return reply(400, "Use action hide, unhide or dismiss with a valid targetType and targetId.", "?error=bad");

  const target = await getTarget(cfg.db, targetType, targetId);
  if (!target) return reply(404, "No such listing.", "?error=missing");

  if (action === "dismiss") await dismissReports(cfg.db, targetType, targetId);
  else await setHidden(cfg.db, targetType, targetId, action === "hide");

  const done = `${action}:${targetType}:${targetId}`;
  return reply(200, `Done: ${action} ${targetType} ${targetId}.`, `?done=${encodeURIComponent(done)}`);
};
