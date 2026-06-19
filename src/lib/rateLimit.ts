import { eq, and } from "drizzle-orm";
import type { Database } from "../db/client";
import { emailRateLimits } from "../db/schema/email";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

// Tune per action: verification/reset emails are abuse-prone, keep them tight.
const LIMITS: Record<"verify_email" | "password_reset", RateLimitConfig> = {
  verify_email: { windowMs: 1000 * 60 * 15, maxRequests: 3 }, // 3 per 15 min
  password_reset: { windowMs: 1000 * 60 * 15, maxRequests: 3 },
};

/**
 * Returns true if the request is allowed, false if the caller should be
 * throttled. Uses a fixed-window counter stored in Postgres so it works
 * correctly even without a KV namespace bound.
 */
export async function checkEmailRateLimit(
  db: Database,
  email: string,
  action: "verify_email" | "password_reset",
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const config = LIMITS[action];
  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();

  const existing = await db
    .select()
    .from(emailRateLimits)
    .where(
      and(eq(emailRateLimits.email, normalizedEmail), eq(emailRateLimits.action, action)),
    )
    .limit(1);

  const row = existing[0];

  if (!row) {
    await db.insert(emailRateLimits).values({
      email: normalizedEmail,
      action,
      requestCount: 1,
      windowStartedAt: now,
      lastRequestAt: now,
    });
    return { allowed: true };
  }

  const windowAgeMs = now.getTime() - new Date(row.windowStartedAt).getTime();

  if (windowAgeMs > config.windowMs) {
    // window expired, reset counter
    await db
      .update(emailRateLimits)
      .set({ requestCount: 1, windowStartedAt: now, lastRequestAt: now })
      .where(eq(emailRateLimits.id, row.id));
    return { allowed: true };
  }

  if (row.requestCount >= config.maxRequests) {
    const retryAfterSeconds = Math.ceil((config.windowMs - windowAgeMs) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  await db
    .update(emailRateLimits)
    .set({ requestCount: row.requestCount + 1, lastRequestAt: now })
    .where(eq(emailRateLimits.id, row.id));
  return { allowed: true };
}
