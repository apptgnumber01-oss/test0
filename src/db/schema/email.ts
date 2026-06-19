import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { emailTokenTypeEnum, emailLogStatusEnum } from "./enums";

/**
 * Email verification tokens (registration). The token itself is never
 * stored in plaintext — only a SHA-256 hash of it — so a DB read alone
 * can't be used to verify someone else's email.
 */
export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(), // email being verified
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    requestIp: varchar("request_ip", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tokenHashUnique: uniqueIndex("email_verification_token_hash_unique").on(t.tokenHash),
    userIdx: index("email_verification_user_idx").on(t.userId),
    expiresAtIdx: index("email_verification_expires_at_idx").on(t.expiresAt),
  }),
);

/** Password reset tokens. Same hash-only storage pattern as above. */
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    requestIp: varchar("request_ip", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tokenHashUnique: uniqueIndex("password_reset_token_hash_unique").on(t.tokenHash),
    userIdx: index("password_reset_user_idx").on(t.userId),
    expiresAtIdx: index("password_reset_expires_at_idx").on(t.expiresAt),
  }),
);

/** Audit log of every transactional email attempt, for abuse prevention + debugging. */
export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    toEmail: varchar("to_email", { length: 255 }).notNull(),
    emailType: varchar("email_type", { length: 50 }).notNull(), // verify_email/welcome/password_reset/order_confirmation/...
    subject: varchar("subject", { length: 255 }).notNull(),
    status: emailLogStatusEnum("status").notNull().default("queued"),
    providerMessageId: varchar("provider_message_id", { length: 150 }), // Resend message id
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("email_logs_user_idx").on(t.userId),
    toEmailIdx: index("email_logs_to_email_idx").on(t.toEmail),
    typeIdx: index("email_logs_type_idx").on(t.emailType),
    createdAtIdx: index("email_logs_created_at_idx").on(t.createdAt),
  }),
);

/**
 * Per-(email, action) rate limit counters, used to throttle verification /
 * reset email requests and prevent abuse (e.g. spamming someone's inbox).
 */
export const emailRateLimits = pgTable(
  "email_rate_limits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull(),
    action: emailTokenTypeEnum("action").notNull(),
    requestCount: integer("request_count").notNull().default(0), // incremented atomically
    windowStartedAt: timestamp("window_started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastRequestAt: timestamp("last_request_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    emailActionUnique: uniqueIndex("email_rate_limits_email_action_unique").on(
      t.email,
      t.action,
    ),
  }),
);
