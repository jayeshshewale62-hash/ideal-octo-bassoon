import { isDemoMode } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getServiceClient } from "@/lib/supabase/server";
import { REACTIONS } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Persists crowd reaction counts. Body: { counts: { "🔥": 3, ... } } (batched client-side). */
export async function POST(req: Request) {
  if (isDemoMode()) return Response.json({ ok: true, demo: true });
  if (!rateLimit(`react:${clientIp(req)}`, 20, 10_000)) {
    return Response.json({ error: "rate limited" }, { status: 429 });
  }
  let counts: Record<string, unknown> = {};
  try {
    const body = await req.json();
    counts = body?.counts ?? {};
  } catch {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const db = getServiceClient();
  const calls: Promise<unknown>[] = [];
  for (const emoji of REACTIONS) {
    const n = Math.min(10, Math.max(0, Math.floor(Number(counts[emoji]) || 0)));
    for (let i = 0; i < n; i++) calls.push(Promise.resolve(db.rpc("increment_reaction", { p_emoji: emoji })));
  }
  await Promise.all(calls);
  return Response.json({ ok: true });
}
