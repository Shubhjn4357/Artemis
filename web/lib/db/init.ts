import { inArray } from "drizzle-orm";
import fs from "fs";
import path from "path";
import { getDb, getIsD1 } from "./client";
import { projects, queueJobs } from "./schema";

/**
 * Artemis Studio Database Initializer.
 * - Locally (`!getIsD1()`), applies Drizzle Kit SQL migrations from `web/drizzle/`
 *   via `drizzle-orm/libsql/migrator` and cancels orphaned in-flight jobs from
 *   prior server runs using Drizzle ORM queries.
 * - On Cloudflare D1 (`getIsD1()`), schema migrations are managed externally via
 *   `wrangler d1 migrations apply` using `web/drizzle/`, so runtime boot only
 *   verifies the D1 binding is reachable.
 */

let isInitialized = false;
let initPromise: Promise<void> | null = null;

function resolveMigrationsFolder(): string {
  const cwdDrizzle = path.resolve(process.cwd(), "drizzle");
  if (fs.existsSync(cwdDrizzle)) {
    return cwdDrizzle;
  }
  return path.resolve(process.cwd(), "web", "drizzle");
}

async function runDatabaseInit(): Promise<void> {
  if (isInitialized) return;

  const database = await getDb();

  if (!getIsD1()) {
    const migrationsFolder = resolveMigrationsFolder();
    if (!fs.existsSync(migrationsFolder)) {
      throw new Error(
        `[db/init] Drizzle migrations folder not found at '${migrationsFolder}'. Run 'npm run db:generate' in web/.`
      );
    }

    const { migrate } = await import("drizzle-orm/libsql/migrator");
    try {
      await migrate(database, { migrationsFolder });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.toLowerCase().includes("already exists")) {
        console.warn(
          "[db/init] Local SQLite tables already exist without Drizzle migration metadata; skipping initial CREATE TABLE migration."
        );
      } else {
        throw err;
      }
    }

    // Auto-cancel orphaned tasks and jobs from prior sessions upon local server boot
    try {
      await database
        .update(projects)
        .set({
          status: "cancelled",
          progressMessage: "Auto-cancelled: server was closed or restarted",
        })
        .where(inArray(projects.status, ["processing", "pending", "queued"]));

      await database
        .update(queueJobs)
        .set({
          status: "cancelled",
          message: "Auto-cancelled: server was closed or restarted",
        })
        .where(inArray(queueJobs.status, ["processing", "pending", "queued", "running"]));
    } catch {
      // Best-effort cleanup
    }
  }

  isInitialized = true;
}

export async function ensureDatabase(): Promise<void> {
  if (isInitialized) return;
  if (!initPromise) {
    initPromise = runDatabaseInit().finally(() => {
      initPromise = null;
    });
  }
  return initPromise;
}
