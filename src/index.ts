import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./types";
import { authRoutes } from "./routes/auth";
import { orderEmailRoutes } from "./routes/orderEmails";
import { mediaRoutes } from "./routes/media";
import { ipRateLimit } from "./middleware/ipRateLimit";

const app = new Hono<{ Bindings: Env }>();

app.use("*", async (c, next) => {
  const corsMiddleware = cors({
    origin: c.env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  });
  return corsMiddleware(c, next);
});

app.get("/", (c) => c.json({ status: "ok", service: "dadar-shop-backend" }));
app.get("/health", (c) => c.json({ status: "ok" }));

// Tighter rate limit on the most abuse-prone auth endpoints.
app.use("/auth/register", ipRateLimit({ windowMs: 60_000, max: 5 }));
app.use("/auth/resend-verification", ipRateLimit({ windowMs: 60_000, max: 3 }));
app.use("/auth/forgot-password", ipRateLimit({ windowMs: 60_000, max: 3 }));
app.use("/auth/login", ipRateLimit({ windowMs: 60_000, max: 10 }));

app.route("/auth", authRoutes);
app.route("/orders", orderEmailRoutes);
app.route("/media", mediaRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  console.error("Unhandled error:", err);
  return c.json({ error: "Internal server error" }, 500);
});

export default app;
