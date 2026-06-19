import type { Context, Next } from "hono";

// Best-effort, per-isolate in-memory limiter. Combined with the DB-backed
// per-email limiter in lib/rateLimit.ts (which is the authoritative,
// cross-isolate control for verification/reset email abuse).
const buckets = new Map<string, { count: number; resetAt: number }>();

export function ipRateLimit(opts: { windowMs: number; max: number }) {
  return async (c: Context, next: Next) => {
    const ip =
      c.req.header("CF-Connecting-IP") ?? c.req.header("x-forwarded-for") ?? "unknown";
    const key = `${c.req.path}:${ip}`;
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
      await next();
      return;
    }

    if (bucket.count >= opts.max) {
      return c.json({ error: "Too many requests, please slow down." }, 429);
    }

    bucket.count += 1;
    await next();
  };
}
