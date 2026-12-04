import { defineConfig } from "drizzle-kit";

const dbUrl = process.env.DATABASE_URL?.trim() || "";
const isPostgres = dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://");

export default defineConfig({
  schema: isPostgres ? "./lib/db/schema-pg.ts" : "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: isPostgres ? "postgresql" : "sqlite",
  dbCredentials: {
    url: dbUrl || "file:../workspace/artemis_studio.db",
  },
});
