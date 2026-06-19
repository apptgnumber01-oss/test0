import { defineConfig } from "drizzle-kit";

// drizzle-kit CLI runs in Node, so plain process.env is fine here.
// (This file is not bundled into the Worker.)
export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  strict: true,
  verbose: true,
});
