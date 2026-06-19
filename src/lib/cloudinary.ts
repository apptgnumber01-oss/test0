/**
 * Generates a signature for direct-to-Cloudinary signed uploads from the
 * client/admin/seller dashboard. The Worker never receives or stores the
 * actual file — it only signs the upload request and later stores the
 * returned public_id + URLs in Postgres (see product_images / product_videos).
 *
 * Flow:
 *   1. Client asks this Worker for a signed upload payload.
 *   2. Client uploads the file directly to Cloudinary's API using that payload.
 *   3. Client sends Cloudinary's response (public_id, secure_url, etc.) back
 *      to this Worker, which saves only those references in the database.
 */
export async function generateCloudinarySignature(opts: {
  apiSecret: string;
  paramsToSign: Record<string, string | number>;
}): Promise<string> {
  const sorted = Object.keys(opts.paramsToSign)
    .sort()
    .map((key) => `${key}=${opts.paramsToSign[key]}`)
    .join("&");
  const toSign = `${sorted}${opts.apiSecret}`;
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(toSign));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function buildCloudinarySignedParams(opts: {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}) {
  const timestamp = Math.floor(Date.now() / 1000);
  return {
    timestamp,
    folder: opts.folder,
    cloudName: opts.cloudName,
    apiKey: opts.apiKey,
  };
}
