import { isDemoMode } from "@/lib/config";
import { getLiveSnapshot } from "@/lib/state";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  if (isDemoMode()) {
    return Response.json({ demo: true, serverNow: Date.now() }, { headers: { "Cache-Control": "no-store" } });
  }
  try {
    const snap = await getLiveSnapshot();
    return Response.json(snap, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[state]", err);
    return Response.json({ error: "Could not load state" }, { status: 503 });
  }
}
