import { Hono } from "hono";
import { z } from "zod";
import { eq, and, isNull, gt } from "drizzle-orm";
import type { Env } from "../types";
import { createDb } from "../db/client";
import { users, customers } from "../db/schema/users";
import { emailVerificationTokens, passwordResetTokens } from "../db/schema/email";
import { hashPassword, verifyPassword } from "../lib/password";
import { signAuthToken } from "../lib/jwt";
import {
  generateRawToken,
  hashToken,
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_RESET_TTL_MS,
} from "../lib/tokens";
import { checkEmailRateLimit } from "../lib/rateLimit";
import { EmailService } from "../services/emailService";

export const authRoutes = new Hono<{ Bindings: Env }>();

const registerSchema = z.object({
  fullName: z.string().min(2).max(255),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  phone: z.string().min(6).max(32).optional(),
});

authRoutes.post("/register", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid input", details: parsed.error.flatten() }, 400);
  }
  const { fullName, email, password, phone } = parsed.data;
  const db = createDb(c.env.DATABASE_URL);
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    // Don't reveal whether the account exists to prevent account enumeration.
    return c.json(
      { message: "If this email can be registered, a verification email has been sent." },
      200,
    );
  }

  const passwordHash = await hashPassword(password);

  const [user] = await db
    .insert(users)
    .values({
      fullName,
      email: normalizedEmail,
      phone,
      passwordHash,
      role: "customer",
      status: "pending",
    })
    .returning();

  await db.insert(customers).values({ userId: user.id });

  await issueVerificationEmail(c.env, db, user.id, user.email, user.fullName);

  return c.json(
    { message: "Account created. Please check your email to verify your account." },
    201,
  );
});

async function issueVerificationEmail(
  env: Env,
  db: ReturnType<typeof createDb>,
  userId: string,
  email: string,
  fullName: string,
) {
  const rateLimit = await checkEmailRateLimit(db, email, "verify_email");
  if (!rateLimit.allowed) {
    return { rateLimited: true, retryAfterSeconds: rateLimit.retryAfterSeconds };
  }

  const rawToken = generateRawToken();
  const tokenHash = await hashToken(rawToken);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

  await db.insert(emailVerificationTokens).values({
    userId,
    tokenHash,
    email,
    expiresAt,
  });

  const emailService = new EmailService(db, env);
  await emailService.sendVerificationEmail({
    userId,
    toEmail: email,
    fullName,
    rawToken,
    expiresInHours: EMAIL_VERIFICATION_TTL_MS / (1000 * 60 * 60),
  });

  return { rateLimited: false };
}

authRoutes.get("/verify-email", async (c) => {
  const token = c.req.query("token");
  if (!token) return c.json({ error: "Missing token" }, 400);

  const db = createDb(c.env.DATABASE_URL);
  const tokenHash = await hashToken(token);

  const rows = await db
    .select()
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.tokenHash, tokenHash),
        isNull(emailVerificationTokens.consumedAt),
        gt(emailVerificationTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);

  const record = rows[0];
  if (!record) {
    return c.json({ error: "Invalid or expired verification link" }, 400);
  }

  await db
    .update(emailVerificationTokens)
    .set({ consumedAt: new Date() })
    .where(eq(emailVerificationTokens.id, record.id));

  const [user] = await db
    .update(users)
    .set({ emailVerified: true, status: "active" })
    .where(eq(users.id, record.userId))
    .returning();

  const emailService = new EmailService(db, c.env);
  await emailService.sendWelcomeEmail({
    userId: user.id,
    toEmail: user.email,
    fullName: user.fullName,
  });

  return c.json({ message: "Email verified successfully." });
});

const resendSchema = z.object({ email: z.string().email() });

authRoutes.post("/resend-verification", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = resendSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const db = createDb(c.env.DATABASE_URL);
  const normalizedEmail = parsed.data.email.toLowerCase().trim();

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);
  const user = rows[0];

  // Always return a generic success response to avoid email enumeration.
  const generic = {
    message: "If this account exists and is unverified, a new verification email has been sent.",
  };

  if (!user || user.emailVerified) return c.json(generic, 200);

  const result = await issueVerificationEmail(c.env, db, user.id, user.email, user.fullName);
  if (result.rateLimited) {
    return c.json(
      { error: "Too many requests. Please try again later.", retryAfterSeconds: result.retryAfterSeconds },
      429,
    );
  }

  return c.json(generic, 200);
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRoutes.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const db = createDb(c.env.DATABASE_URL);
  const normalizedEmail = parsed.data.email.toLowerCase().trim();

  const rows = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  const user = rows[0];

  if (!user) return c.json({ error: "Invalid email or password" }, 401);

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) return c.json({ error: "Invalid email or password" }, 401);

  if (!user.emailVerified) {
    return c.json({ error: "Please verify your email before logging in." }, 403);
  }

  if (user.status === "suspended" || user.status === "banned") {
    return c.json({ error: "Your account is not active. Contact support." }, 403);
  }

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));

  const token = await signAuthToken(
    { sub: user.id, role: user.role, email: user.email },
    c.env.JWT_SECRET,
  );

  return c.json({
    token,
    user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
  });
});

const forgotPasswordSchema = z.object({ email: z.string().email() });

authRoutes.post("/forgot-password", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const db = createDb(c.env.DATABASE_URL);
  const normalizedEmail = parsed.data.email.toLowerCase().trim();

  const generic = {
    message: "If this email is registered, a password reset link has been sent.",
  };

  const rows = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  const user = rows[0];
  if (!user) return c.json(generic, 200);

  const rateLimit = await checkEmailRateLimit(db, normalizedEmail, "password_reset");
  if (!rateLimit.allowed) {
    return c.json(
      { error: "Too many requests. Please try again later.", retryAfterSeconds: rateLimit.retryAfterSeconds },
      429,
    );
  }

  const rawToken = generateRawToken();
  const tokenHash = await hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await db.insert(passwordResetTokens).values({ userId: user.id, tokenHash, expiresAt });

  const emailService = new EmailService(db, c.env);
  await emailService.sendForgotPasswordEmail({
    userId: user.id,
    toEmail: user.email,
    fullName: user.fullName,
    rawToken,
    expiresInMinutes: PASSWORD_RESET_TTL_MS / (1000 * 60),
  });

  return c.json(generic, 200);
});

const resetPasswordSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

authRoutes.post("/reset-password", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  const db = createDb(c.env.DATABASE_URL);
  const tokenHash = await hashToken(parsed.data.token);

  const rows = await db
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.consumedAt),
        gt(passwordResetTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);

  const record = rows[0];
  if (!record) return c.json({ error: "Invalid or expired reset link" }, 400);

  const newPasswordHash = await hashPassword(parsed.data.newPassword);

  const [user] = await db
    .update(users)
    .set({ passwordHash: newPasswordHash })
    .where(eq(users.id, record.userId))
    .returning();

  await db
    .update(passwordResetTokens)
    .set({ consumedAt: new Date() })
    .where(eq(passwordResetTokens.id, record.id));

  const emailService = new EmailService(db, c.env);
  await emailService.sendPasswordChangedEmail({
    userId: user.id,
    toEmail: user.email,
    fullName: user.fullName,
  });

  return c.json({ message: "Password reset successfully." });
});
