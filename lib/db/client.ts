import { createClient, type Client } from "@libsql/client";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle as drizzleD1 } from "drizzle-orm/d1";
import { drizzle as drizzleLibsql, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as sqliteSchema from "./schema";
import path from "path";
import fs from "fs";

/**
 * Universal Database Client for Artemis Studio.
 * - On Cloudflare Workers (and when `env.DB` is bound or `USE_CLOUDFLARE_D1=true`),
 *   uses Cloudflare D1 (`drizzle-orm/d1`).
 * - Locally (`npm run dev`), uses local LibSQL/SQLite in `../workspace/artemis_studio.db`.
 */

const MISSING_WORKER_DB_MESSAGE =
  "Cloudflare D1 binding 'DB' is not configured. Ensure `d1_databases` with `binding: \"DB\"` is set in `web/wrangler.jsonc`.";

type D1Binding = Parameters<typeof drizzleD1>[0];
export type AppDatabase = LibSQLDatabase<typeof sqliteSchema>;

function isEdgeOrWorkerRuntime(): boolean {
  if (typeof process !== "undefined" && process.env?.NEXT_RUNTIME === "edge") {
    return true;
  }
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
    return true;
  }
  if (typeof (globalThis as Record<string, unknown>).WebSocketPair !== "undefined") {
    return true;
  }
  if (
    typeof (globalThis as Record<string, unknown>).caches !== "undefined" &&
    typeof (globalThis as Record<string, unknown>).window === "undefined"
  ) {
    return true;
  }
  if (typeof process === "undefined" || typeof process.versions?.node === "undefined") {
    return true;
  }
  return false;
}

function getD1FromGlobalContext(): D1Binding | null {
  try {
    const cfCtx = (globalThis as Record<symbol, { env?: Record<string, unknown> } | undefined>)[
      Symbol.for("__cloudflare-context__")
    ];
    const binding = cfCtx?.env?.DB as D1Binding | undefined;
    return binding ?? null;
  } catch {
    return null;
  }
}

async function resolveD1Binding(): Promise<D1Binding | null> {
  const globalBinding = getD1FromGlobalContext();
  if (globalBinding) {
    return globalBinding;
  }

  const useD1InNode =
    typeof process !== "undefined" && process.env?.USE_CLOUDFLARE_D1 === "true";

  if (isEdgeOrWorkerRuntime() || useD1InNode) {
    try {
      const ctx = await getCloudflareContext({ async: true });
      const env = ctx?.env as Record<string, unknown> | undefined;
      return (env?.DB as D1Binding | undefined) ?? null;
    } catch {
      return null;
    }
  }

  return null;
}

export function getIsD1(): boolean {
  if (getD1FromGlobalContext() !== null) {
    return true;
  }
  if (typeof process !== "undefined" && process.env?.USE_CLOUDFLARE_D1 === "true") {
    return true;
  }
  return isEdgeOrWorkerRuntime();
}

export function getIsPostgres(): boolean {
  return false;
}

export const isPostgres = false;

function getLocalDatabaseUrl(): string {
  const rawUrl =
    typeof process !== "undefined" ? process.env?.DATABASE_URL?.trim() || "" : "";

  if (rawUrl.startsWith("file:") || rawUrl.startsWith("libsql:") || rawUrl.startsWith("http")) {
    return rawUrl;
  }

  const dataDir = path.resolve(process.cwd(), "..", "workspace");
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  } catch {
    // Ignore on read-only runtimes
  }
  const dbPath = path.resolve(dataDir, "artemis_studio.db");
  return `file:${dbPath.replace(/\\/g, "/")}`;
}

let cachedUrl: string | null = null;
let cachedLocalDb: AppDatabase | null = null;
let cachedClient: Client | null = null;

function getLocalDbSync(): AppDatabase {
  const targetUrl = getLocalDatabaseUrl();
  if (cachedLocalDb && cachedUrl === targetUrl) {
    return cachedLocalDb;
  }

  const libsqlClient = createClient({
    url: targetUrl,
    authToken: typeof process !== "undefined" ? process.env?.DATABASE_AUTH_TOKEN : undefined,
  });
  cachedClient = libsqlClient;
  cachedUrl = targetUrl;
  cachedLocalDb = drizzleLibsql(libsqlClient, { schema: sqliteSchema });
  return cachedLocalDb;
}

function getDbSync(): AppDatabase | null {
  const d1 = getD1FromGlobalContext();
  if (d1) {
    return drizzleD1(d1, { schema: sqliteSchema }) as unknown as AppDatabase;
  }
  if (isEdgeOrWorkerRuntime() || (typeof process !== "undefined" && process.env?.USE_CLOUDFLARE_D1 === "true")) {
    return null;
  }
  return getLocalDbSync();
}

export async function getDb(): Promise<AppDatabase> {
  const d1 = await resolveD1Binding();
  if (d1) {
    return drizzleD1(d1, { schema: sqliteSchema }) as unknown as AppDatabase;
  }
  if (isEdgeOrWorkerRuntime() || (typeof process !== "undefined" && process.env?.USE_CLOUDFLARE_D1 === "true")) {
    throw new Error(MISSING_WORKER_DB_MESSAGE);
  }
  return getLocalDbSync();
}

export function getLibsqlClient(): Client | null {
  if (getIsD1()) {
    return null;
  }
  getLocalDbSync();
  return cachedClient;
}

function createDeferredDbProxy(): AppDatabase {
  type Op = { prop: PropertyKey; args?: unknown[] };
  const makeChain = (ops: Op[]): unknown => {
    const target = () => {};
    return new Proxy(target, {
      get(_t, prop) {
        if (typeof prop === "symbol") {
          return undefined;
        }
        if (prop === "then" || prop === "catch" || prop === "finally") {
          const promise = getDb().then((realDb) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            let current: any = realDb;
            for (const op of ops) {
              const member = current[op.prop];
              current = op.args !== undefined ? member.apply(current, op.args) : member;
            }
            return current;
          });
          return promise[prop].bind(promise);
        }
        return makeChain([...ops, { prop }]);
      },
      apply(_t, _thisArg, args) {
        if (ops.length === 0) {
          throw new TypeError("db is not directly callable");
        }
        const last = ops[ops.length - 1];
        const nextOps = [...ops.slice(0, -1), { prop: last.prop, args }];
        return makeChain(nextOps);
      },
    });
  };
  return makeChain([]) as AppDatabase;
}

export const db: AppDatabase = new Proxy({} as AppDatabase, {
  get(_target, prop) {
    const syncDb = getDbSync();
    const instance = syncDb ?? createDeferredDbProxy();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export const client: Client | null = null;

export const activeSchema: typeof sqliteSchema = sqliteSchema;
