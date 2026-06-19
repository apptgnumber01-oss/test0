import type { Context, Next } from "hono";
import type { Env } from "../types";
import { verifyAuthToken } from "../lib/jwt";

export async function requireAuth(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return c.json({ error: "Missing or invalid Authorization header" }, 401);
  }
  const token = authHeader.slice("Bearer ".length);
  try {
    const payload = await verifyAuthToken(token, c.env.JWT_SECRET);
    c.set("authPayload", payload);
  } catch {
    return c.json({ error: "Invalid or expired token" }, 401);
  }
  await next();
}
