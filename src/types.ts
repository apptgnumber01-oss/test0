export interface Env {
  // Secrets (set via `wrangler secret put`, or .dev.vars for local dev)
  DATABASE_URL: string;
  JWT_SECRET: string;
  RESEND_API_KEY: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;

  // Vars (wrangler.toml [vars], safe to be non-secret)
  APP_URL: string;
  CORS_ORIGIN: string;
  EMAIL_FROM: string;
  CLOUDINARY_CLOUD_NAME: string;

  // KV namespace used for rate limiting (bind in wrangler.toml if enabled)
  RATE_LIMIT_KV?: KVNamespace;
}
