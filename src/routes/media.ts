import { Hono } from "hono";
import type { Env } from "../types";
import { requireAuth } from "../middleware/auth";
import { generateCloudinarySignature } from "../lib/cloudinary";

export const mediaRoutes = new Hono<{ Bindings: Env }>();

mediaRoutes.use("*", requireAuth);

/**
 * Returns a signed payload the client uses to upload directly to Cloudinary.
 * The Worker never touches the binary file — only signs the request and,
 * afterwards, persists the returned public_id/url references via the
 * product-images / product-videos / review-images endpoints.
 */
mediaRoutes.post("/sign-upload", async (c) => {
  const role = c.get("authPayload")?.role;
  if (role !== "seller" && role !== "admin" && role !== "super_admin") {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await c.req.json().catch(() => ({}));
  const folder = typeof body.folder === "string" ? body.folder : "dadar-shop/products";

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = { timestamp, folder };

  const signature = await generateCloudinarySignature({
    apiSecret: c.env.CLOUDINARY_API_SECRET,
    paramsToSign,
  });

  return c.json({
    timestamp,
    folder,
    signature,
    apiKey: c.env.CLOUDINARY_API_KEY,
    cloudName: c.env.CLOUDINARY_CLOUD_NAME,
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.env.CLOUDINARY_CLOUD_NAME}/auto/upload`,
  });
});
