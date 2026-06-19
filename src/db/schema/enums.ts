import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "customer",
  "seller",
  "admin",
  "super_admin",
]);

export const userStatusEnum = pgEnum("user_status", [
  "active",
  "suspended",
  "banned",
  "pending",
]);

export const sellerStatusEnum = pgEnum("seller_status", [
  "pending",
  "approved",
  "rejected",
  "suspended",
]);

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "pending_review",
  "active",
  "rejected",
  "archived",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "confirmed",
  "processing",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "returned",
  "refunded",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cod",
  "bkash",
  "nagad",
  "rocket",
  "card",
  "bank_transfer",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "authorized",
  "paid",
  "failed",
  "refunded",
  "partially_refunded",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "order_payment",
  "refund",
  "payout",
  "wallet_topup",
  "adjustment",
]);

export const transactionStatusEnum = pgEnum("transaction_status", [
  "pending",
  "completed",
  "failed",
  "reversed",
]);

export const couponTypeEnum = pgEnum("coupon_discount_type", ["percent", "flat"]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "order",
  "payment",
  "promotion",
  "system",
  "support",
  "review",
]);

export const ticketStatusEnum = pgEnum("ticket_status", [
  "open",
  "in_progress",
  "resolved",
  "closed",
]);

export const ticketPriorityEnum = pgEnum("ticket_priority", [
  "low",
  "medium",
  "high",
  "urgent",
]);

export const addressTypeEnum = pgEnum("address_type", ["shipping", "billing", "both"]);

export const emailTokenTypeEnum = pgEnum("email_token_type", [
  "verify_email",
  "password_reset",
]);

export const emailLogStatusEnum = pgEnum("email_log_status", [
  "queued",
  "sent",
  "failed",
  "bounced",
]);
