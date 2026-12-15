import { eq } from "drizzle-orm";
import { db, activeSchema } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";

export interface ProviderSpec {
  id: string;
  name: string;
  envId: string;
  envSecret: string;
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
  maxLength: number;
}

export function normalizeSocialProvider(provider: string): string {
  const clean = (provider || "").trim().toLowerCase();
  if (clean === "instagram") return "instagram-standalone";
  return clean;
}

export const PROVIDER_SPECS: Record<string, ProviderSpec> = {
  youtube: {
    id: "youtube",
    name: "YouTube",
    envId: "GOOGLE_CLIENT_ID",
    envSecret: "GOOGLE_CLIENT_SECRET",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: [
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ],
    maxLength: 5000,
  },
  "instagram-standalone": {
    id: "instagram-standalone",
    name: "Instagram",
    envId: "INSTAGRAM_APP_ID",
    envSecret: "INSTAGRAM_APP_SECRET",
    authUrl: "https://www.instagram.com/oauth/authorize",
    tokenUrl: "https://api.instagram.com/oauth/access_token",
    scopes: [
      "instagram_business_basic",
      "instagram_business_content_publish",
      "instagram_business_manage_comments",
      "instagram_business_manage_insights",
      "instagram_business_manage_messages",
    ],
    maxLength: 2200,
  },
  twitch: {
    id: "twitch",
    name: "Twitch",
    envId: "TWITCH_CLIENT_ID",
    envSecret: "TWITCH_CLIENT_SECRET",
    authUrl: "https://id.twitch.tv/oauth2/authorize",
    tokenUrl: "https://id.twitch.tv/oauth2/token",
    scopes: ["channel:manage:broadcast", "chat:read", "chat:edit", "user:read:email"],
    maxLength: 500,
  },
  facebook: {
    id: "facebook",
    name: "Facebook Page",
    envId: "FACEBOOK_APP_ID",
    envSecret: "FACEBOOK_APP_SECRET",
    authUrl: "https://www.facebook.com/v20.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v20.0/oauth/access_token",
    scopes: ["pages_show_list", "pages_manage_posts", "pages_read_engagement", "publish_video"],
    maxLength: 63206,
  },
};

function readEnv(key: string): string {
  const val = (process.env[key] || "").trim();
  if (!val || val.startsWith("your_")) return "";
  return val;
}

export async function getProviderCredentials(provider: string): Promise<{ clientId: string; clientSecret: string }> {
  const spec = PROVIDER_SPECS[provider];
  if (!spec) return { clientId: "", clientSecret: "" };

  let clientId = readEnv(spec.envId);
  let clientSecret = readEnv(spec.envSecret);

  try {
    await ensureDatabase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const database = db as any;
    const rows = await database
      .select()
      .from(activeSchema.systemSettings)
      .where(eq(activeSchema.systemSettings.key, `social_cred:${provider}`))
      .limit(1);
    if (rows?.[0]?.value) {
      const parsed = JSON.parse(rows[0].value);
      if (parsed.client_id) clientId = String(parsed.client_id).trim();
      if (parsed.client_secret) clientSecret = String(parsed.client_secret).trim();
    }
  } catch {
    // Fallback to env vars if DB read fails
  }

  return { clientId, clientSecret };
}

export async function saveProviderCredentials(provider: string, clientId: string, clientSecret: string) {
  await ensureDatabase();
  const now = new Date().toISOString();
  const key = `social_cred:${provider}`;
  const value = JSON.stringify({ client_id: clientId.trim(), client_secret: clientSecret.trim() });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const existing = await database
    .select()
    .from(activeSchema.systemSettings)
    .where(eq(activeSchema.systemSettings.key, key))
    .limit(1);
  if (existing?.length) {
    await database
      .update(activeSchema.systemSettings)
      .set({ value, updatedAt: now })
      .where(eq(activeSchema.systemSettings.key, key));
  } else {
    await database.insert(activeSchema.systemSettings).values({ key, value, updatedAt: now });
  }
}

export async function getSocialConnections() {
  await ensureDatabase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const rows = await database.select().from(activeSchema.socialAccounts);
  const map: Record<string, {
    id: string;
    platform: string;
    username: string;
    accountId: string | null;
    avatarUrl: string | null;
    accessToken: string | null;
    refreshToken: string | null;
    tokenExpiresAt: number | null;
    scopesJson: string | null;
    updatedAt: string;
  }> = {};
  for (const row of rows || []) {
    if (row.isConnected === 1) {
      map[row.platform] = row;
    }
  }
  return map;
}

export async function upsertSocialConnection(input: {
  platform: string;
  username: string;
  accountId?: string;
  avatarUrl?: string;
  accessToken: string;
  refreshToken?: string;
  expiresInSec?: number;
  meta?: Record<string, unknown>;
}) {
  await ensureDatabase();
  const now = new Date().toISOString();
  const expiresAt = Math.floor(Date.now() / 1000) + (input.expiresInSec || 3600);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const existing = await database
    .select()
    .from(activeSchema.socialAccounts)
    .where(eq(activeSchema.socialAccounts.platform, input.platform))
    .limit(1);

  const scopesJson = JSON.stringify(input.meta || {});
  if (existing?.length) {
    await database
      .update(activeSchema.socialAccounts)
      .set({
        username: input.username,
        accountId: input.accountId || input.platform,
        avatarUrl: input.avatarUrl || "",
        accessToken: input.accessToken,
        refreshToken: input.refreshToken || existing[0].refreshToken || "",
        tokenExpiresAt: expiresAt,
        isConnected: 1,
        scopesJson,
        updatedAt: now,
      })
      .where(eq(activeSchema.socialAccounts.platform, input.platform));
  } else {
    await database.insert(activeSchema.socialAccounts).values({
      id: `sa_${input.platform}`,
      userId: "local_creator",
      platform: input.platform,
      username: input.username,
      accountId: input.accountId || input.platform,
      avatarUrl: input.avatarUrl || "",
      accessToken: input.accessToken,
      refreshToken: input.refreshToken || "",
      tokenExpiresAt: expiresAt,
      isConnected: 1,
      scopesJson,
      updatedAt: now,
    });
  }
}

export async function disconnectSocialPlatform(platform: string) {
  await ensureDatabase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  await database
    .delete(activeSchema.socialAccounts)
    .where(eq(activeSchema.socialAccounts.platform, platform));
}
