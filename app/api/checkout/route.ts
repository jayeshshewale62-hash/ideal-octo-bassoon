import { isDemoMode, siteUrlFrom } from "@/lib/config";
import { createCheckoutSession } from "@/lib/dodo";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getServiceClient } from "@/lib/supabase/server";
import { validateCheckout } from "@/lib/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  if (isDemoMode()) {
    return Response.json({ error: "Payments are disabled in Demo Mode." }, { status: 400 });
  }
  if (!rateLimit(`checkout:${clientIp(req)}`, 8, 60_000)) {
    return Response.json({ error: "Slow down — too many checkout attempts. Try again in a minute." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 4_000) throw new Error("too large");
    body = JSON.parse(text);
    if (!body || typeof body !== "object") throw new Error("bad body");
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = validateCheckout(body);
  if (!parsed.ok) return Response.json({ error: parsed.error, field: parsed.field }, { status: 422 });
  const input = parsed.data;

  // Don't take money for a dead clock.
  const { data: state, error } = await getServiceClient()
    .from("site_state")
    .select("expires_at,is_locked")
    .eq("id", 1)
    .single();
  if (error) {
    console.error("[checkout] state", error);
    return Response.json({ error: "Clock unavailable. Try again." }, { status: 503 });
  }
  if (state.is_locked || new Date(state.expires_at).getTime() <= Date.now()) {
    return Response.json({ error: "The clock is dead. dontletitdie.lol is locked forever." }, { status: 409 });
  }

  const metadata: Record<string, string> = {
    kind: input.kind,
    name: input.name,
    handle: input.handle,
    platform: input.platform,
    message: input.message,
  };
  if (input.kind !== "sabotage") {
    metadata.profile_url = input.profileUrl;
    if (input.youtubeVideoId) metadata.youtube_video_id = input.youtubeVideoId;
  }

  const base = siteUrlFrom(req);
  const returnParams = new URLSearchParams(
    input.kind === "sabotage" ? { sabotaged: "1", h: input.handle } : { saved: "1", h: input.handle, k: input.kind },
  );

  try {
    const { checkoutUrl } = await createCheckoutSession({
      kind: input.kind,
      returnUrl: `${base}/?${returnParams.toString()}`,
      metadata,
    });
    return Response.json({ url: checkoutUrl });
  } catch (err) {
    console.error("[checkout]", err);
    return Response.json({ error: "Payment provider unavailable. Try again in a moment." }, { status: 502 });
  }
}
