/** Edge micro-cache helpers (Cloudflare Cache API — free, per colo). */
export function edgeCache(locals: App.Locals): Cache | null {
  const c = locals?.runtime?.caches as unknown as { default?: Cache } | undefined;
  return c?.default ?? null;
}

export function waitUntil(locals: App.Locals, p: Promise<unknown>) {
  try {
    locals.runtime.ctx.waitUntil(p);
  } catch {
    void p;
  }
}
