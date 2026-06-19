import { Hono } from "hono";
import { z } from "zod";
import { eq } from "drizzle-orm";
import type { Env } from "../types";
import { createDb } from "../db/client";
import { orders, orderItems } from "../db/schema/orders";
import { users } from "../db/schema/users";
import { EmailService } from "../services/emailService";
import { requireAuth } from "../middleware/auth";

export const orderEmailRoutes = new Hono<{ Bindings: Env }>();

orderEmailRoutes.use("*", requireAuth);

/**
 * Triggered right after an order is successfully created/paid.
 * In production this is normally called from the checkout/order-creation
 * flow itself rather than as a standalone public endpoint.
 */
orderEmailRoutes.post("/:orderId/send-confirmation", async (c) => {
  const orderId = c.req.param("orderId");
  const db = createDb(c.env.DATABASE_URL);

  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return c.json({ error: "Order not found" }, 404);

  const [user] = await db.select().from(users).where(eq(users.id, order.userId)).limit(1);
  if (!user) return c.json({ error: "User not found" }, 404);

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));

  const emailService = new EmailService(db, c.env);
  await emailService.sendOrderConfirmationEmail({
    userId: user.id,
    toEmail: user.email,
    fullName: user.fullName,
    orderId: order.id,
    orderNumber: order.orderNumber,
    items: items.map((i) => ({
      name: i.productNameSnapshot,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
    })),
    grandTotal: Number(order.grandTotal),
  });

  return c.json({ message: "Order confirmation email sent." });
});

const statusUpdateSchema = z.object({
  status: z.string().min(2),
});

/**
 * Triggered by admin/seller order-status updates (e.g. shipped, delivered).
 */
orderEmailRoutes.post("/:orderId/send-status-update", async (c) => {
  const orderId = c.req.param("orderId");
  const body = await c.req.json().catch(() => null);
  const parsed = statusUpdateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: "Invalid input" }, 400);

  // Only admins and sellers trigger status-update emails.
  const role = c.get("authPayload")?.role;
  if (role !== "admin" && role !== "super_admin" && role !== "seller") {
    return c.json({ error: "Forbidden" }, 403);
  }

  const db = createDb(c.env.DATABASE_URL);
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return c.json({ error: "Order not found" }, 404);

  const [user] = await db.select().from(users).where(eq(users.id, order.userId)).limit(1);
  if (!user) return c.json({ error: "User not found" }, 404);

  const emailService = new EmailService(db, c.env);
  await emailService.sendOrderStatusUpdateEmail({
    userId: user.id,
    toEmail: user.email,
    fullName: user.fullName,
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: parsed.data.status,
    trackingNumber: order.trackingNumber,
    courierName: order.courierName,
  });

  return c.json({ message: "Order status update email sent." });
});
