import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config";

let cached: SupabaseClient | null = null;

/** Service-role client. Server only — bypasses RLS. */
export function getServiceClient(): SupabaseClient {
  if (!cached) {
    cached = createClient(env.supabaseUrl!, env.supabaseServiceKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
  }
  return cached;
}
