import { createClient, type Client } from "@libsql/client";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleLibsql, type LibSQLDatabase } from "drizzle-orm/libsql";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import * as sqliteSchema from "./schema";
import * as pgSchema from "./schema-pg";
import path from "path";
import fs from "fs";

/**
 * Universal Database Client for Artemis Studio.
 * - Uses Neon Serverless PostgreSQL when DATABASE_URL is a postgres:// or postgresql:// URL (Cloudflare Workers & Production).
 * - Falls back to local LibSQL/SQLite in ../workspace/artemis_studio.db for zero-setup offline development.
 */

const rawUrl = process.env.DATABASE_URL?.trim() || "";
export const isPostgres = rawUrl.startsWith("postgres://") || rawUrl.startsWith("postgresql://");

function getLocalDatabaseUrl(): string {
  if (rawUrl !== "") {
    return rawUrl;
  }
  const dataDir = path.resolve(process.cwd(), "..", "workspace");
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  } catch {
    // Ignore on read-only edge runtimes
  }
  const dbPath = path.resolve(dataDir, "artemis_studio.db");
  return `file:${dbPath.replace(/\\/g, "/")}`;
}

let client: Client | null = null;

function createDb(): LibSQLDatabase<typeof sqliteSchema> {
  if (isPostgres) {
    const sql = neon(rawUrl);
    return drizzleNeon(sql, { schema: pgSchema }) as unknown as LibSQLDatabase<typeof sqliteSchema>;
  }
  client = createClient({
    url: getLocalDatabaseUrl(),
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });
  return drizzleLibsql(client, { schema: sqliteSchema });
}

export const db = createDb();
export { client };
export const activeSchema = isPostgres ? pgSchema : sqliteSchema;
