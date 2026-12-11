import type { APIRoute } from "astro";
import { CLEAR_COOKIE } from "@/lib/admin";

export const POST: APIRoute = () =>
  new Response(null, { status: 303, headers: { Location: "/admin/moderation", "Set-Cookie": CLEAR_COOKIE, "Cache-Control": "no-store" } });
