import { isDemoMode } from "@/lib/config";
import { demoSaviorUrl } from "@/lib/demo";
import { getServiceClient } from "@/lib/supabase/server";
import { sanitizeUrl } from "@/lib/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function redirect(url: string) {
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

/** Atomically counts the outbound click, then 302s to the creator's verified URL. */
export async function GET(req: Request, { params }: { params: Promise<{ saviorId: string }> }) {
  const { saviorId } = await params;
  const home = new URL("/", req.url).toString();

  if (isDemoMode()) {
    const url = sanitizeUrl(demoSaviorUrl(saviorId));
    return redirect(url ?? home);
  }

  if (!UUID.test(saviorId)) return redirect(home);
  const { data, error } = await getServiceClient().rpc("increment_savior_clicks", { p_savior_id: saviorId });
  if (error) console.error("[go]", error);
  const url = sanitizeUrl(typeof data === "string" ? data : null);
  return redirect(url ?? home);
}
