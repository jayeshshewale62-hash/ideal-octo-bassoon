export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Authoritative server clock. Clients compute serverTimeOffset from this (RTT-corrected). */
export function GET() {
  return Response.json(
    { now: Date.now() },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
