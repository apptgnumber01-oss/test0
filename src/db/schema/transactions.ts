import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { users, sellers } from "./users";
import { orders } from "./orders";
import { payments } from "./payments";
import { transactionTypeEnum, transactionStatusEnum } from "./enums";

/**
 * Append-only financial ledger. Every money movement (customer payment,
 * refund, seller payout, manual adjustment) gets a row here for audit and
 * reconciliation, independent of the order/payment lifecycle tables above.
 */
export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: transactionTypeEnum("type").notNull(),
    status: transactionStatusEnum("status").notNull().default("pending"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    sellerId: uuid("seller_id").references(() => sellers.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    paymentId: uuid("payment_id").references(() => payments.id, {
      onDelete: "set null",
    }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 10 }).notNull().default("BDT"),
    description: text("description"),
    referenceId: varchar("reference_id", { length: 150 }), // external gateway/payout ref
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("transactions_user_idx").on(t.userId),
    sellerIdx: index("transactions_seller_idx").on(t.sellerId),
    orderIdx: index("transactions_order_idx").on(t.orderId),
    typeIdx: index("transactions_type_idx").on(t.type),
    createdAtIdx: index("transactions_created_at_idx").on(t.createdAt),
  }),
);
