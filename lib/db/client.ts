import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import path from "path";
import fs from "fs";

/**
 * Universal Database Client for Artemis Studio.
 * Connects to local file SQLite/LibSQL database by default (zero-setup offline development),
 * or remote cloud PostgreSQL/Neon/Turso if DATABASE_URL is provided.
 */

function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== "") {
    return process.env.DATABASE_URL;
  }
  // Store db file in project workspace directory for consistency
  const dataDir = path.resolve(process.cwd(), "..", "workspace");
  if (!fs.existsSync(dataDir)) {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
    } catch {
      // fallback to cwd
    }
  }
  const dbPath = path.resolve(dataDir, "artemis_studio.db");
  return `file:${dbPath.replace(/\\/g, "/")}`;
}

const client = createClient({
  url: getDatabaseUrl(),
  authToken: process.env.DATABASE_AUTH_TOKEN,
});

export const db = drizzle(client, { schema });
export { client };
