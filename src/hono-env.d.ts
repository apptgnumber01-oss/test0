import type { AuthPayload } from "../lib/jwt";

declare module "hono" {
  interface ContextVariableMap {
    authPayload: AuthPayload;
  }
}
