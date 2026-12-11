import type { APIRoute } from "astro";
import { json } from "@/lib/config";
import { vapidFromEnv } from "@/lib/push";

/** The public VAPID key browsers subscribe with, or enabled: false while push isn't configured. */
export const GET: APIRoute = ({ locals }) => {
  const vapid = vapidFromEnv((locals.runtime?.env ?? {}) as Env);
  return json(vapid ? { enabled: true, publicKey: vapid.publicKey } : { enabled: false }, { cache: "public, max-age=300" });
};
