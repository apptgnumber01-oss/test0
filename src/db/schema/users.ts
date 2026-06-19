import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  numeric,
  integer,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { userRoleEnum, userStatusEnum, sellerStatusEnum } from "./enums";

/** Core identity table. One row per person who can log in. */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    passwordHash: text("password_hash").notNull(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    role: userRoleEnum("role").notNull().default("customer"),
    status: userStatusEnum("status").notNull().default("pending"),
    emailVerified: boolean("email_verified").notNull().default(false),
    phoneVerified: boolean("phone_verified").notNull().default(false),
    avatarPublicId: varchar("avatar_public_id", { length: 255 }), // Cloudinary public_id
    avatarUrl: text("avatar_url"), // Cloudinary delivery URL
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => ({
    emailUnique: uniqueIndex("users_email_unique").on(sql`lower(${t.email})`),
    phoneIdx: index("users_phone_idx").on(t.phone),
    roleIdx: index("users_role_idx").on(t.role),
    statusIdx: index("users_status_idx").on(t.status),
  }),
);

/** Fine-grained permission roles, separate from the coarse users.role enum. */
export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    permissions: text("permissions").notNull().default("[]"), // JSON-encoded string[]
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    nameUnique: uniqueIndex("roles_name_unique").on(t.name),
  }),
);

/** Join table: a user can hold multiple fine-grained roles (mostly for admins). */
export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userRoleUnique: uniqueIndex("user_roles_unique").on(t.userId, t.roleId),
  }),
);

/** Admin profile / staff metadata, 1:1 with users where role = admin|super_admin. */
export const admins = pgTable(
  "admins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    department: varchar("department", { length: 100 }),
    employeeId: varchar("employee_id", { length: 50 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userUnique: uniqueIndex("admins_user_id_unique").on(t.userId),
  }),
);

/** Seller / vendor storefront profile, 1:1 with users where role = seller. */
export const sellers = pgTable(
  "sellers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storeName: varchar("store_name", { length: 255 }).notNull(),
    storeSlug: varchar("store_slug", { length: 255 }).notNull(),
    storeDescription: text("store_description"),
    logoPublicId: varchar("logo_public_id", { length: 255 }),
    logoUrl: text("logo_url"),
    bannerPublicId: varchar("banner_public_id", { length: 255 }),
    bannerUrl: text("banner_url"),
    status: sellerStatusEnum("status").notNull().default("pending"),
    businessRegistrationNo: varchar("business_registration_no", { length: 100 }),
    taxId: varchar("tax_id", { length: 100 }),
    commissionRate: numeric("commission_rate", { precision: 5, scale: 2 })
      .notNull()
      .default("10.00"), // percent taken by platform
    payoutBankName: varchar("payout_bank_name", { length: 150 }),
    payoutAccountNumber: varchar("payout_account_number", { length: 100 }),
    payoutAccountName: varchar("payout_account_name", { length: 150 }),
    ratingAvg: numeric("rating_avg", { precision: 3, scale: 2 }).notNull().default("0"),
    ratingCount: integer("rating_count").notNull().default(0),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userUnique: uniqueIndex("sellers_user_id_unique").on(t.userId),
    slugUnique: uniqueIndex("sellers_store_slug_unique").on(t.storeSlug),
    statusIdx: index("sellers_status_idx").on(t.status),
  }),
);

/** Customer profile, 1:1 with users where role = customer. Loyalty/rewards live here. */
export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tier: varchar("tier", { length: 20 }).notNull().default("Silver"), // Silver/Gold/Platinum
    rewardPoints: integer("reward_points").notNull().default(0),
    referralCode: varchar("referral_code", { length: 32 }),
    referredByUserId: uuid("referred_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userUnique: uniqueIndex("customers_user_id_unique").on(t.userId),
    referralUnique: uniqueIndex("customers_referral_code_unique").on(t.referralCode),
  }),
);
