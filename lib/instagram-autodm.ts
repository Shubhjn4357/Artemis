import { desc, eq, sql } from "drizzle-orm";
import { db, activeSchema } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import { getProviderCredentials, getSocialConnections } from "@/lib/social-hub";

export interface IgMediaInsights {
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saved: number;
  total_interactions: number;
}

export interface IgMediaItem {
  id: string;
  caption: string;
  media_type: string;
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
  insights: IgMediaInsights;
}

export interface IgAccountSession {
  accountId: string;
  username: string;
  avatarUrl: string;
  accessToken: string;
  apiBase: string;
}

async function resolveIgAccountIdOnTheFly(accessToken: string, apiBase: string): Promise<{ accountId: string; username: string; avatarUrl: string } | null> {
  // 1. Try me/accounts
  try {
    const r = await fetch(
      `https://graph.facebook.com/v22.0/me/accounts?fields=id,name,instagram_business_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(accessToken)}`,
      { cache: "no-store" }
    );
    if (r.ok) {
      const d = await r.json();
      for (const page of d?.data || []) {
        if (page?.instagram_business_account?.id) {
          return {
            accountId: String(page.instagram_business_account.id),
            username: String(page.instagram_business_account.username || page.name || "Instagram"),
            avatarUrl: String(page.instagram_business_account.profile_picture_url || ""),
          };
        }
      }
    }
  } catch {
    // continue
  }

  // 2. Fallback: Meta Unified Login stores granted IG IDs in debug_token granular_scopes
  try {
    const { clientId, clientSecret } = await getProviderCredentials("instagram-standalone");
    if (clientId && clientSecret) {
      const dbg = await fetch(
        `https://graph.facebook.com/v22.0/debug_token?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(`${clientId}|${clientSecret}`)}`,
        { cache: "no-store" }
      );
      if (dbg.ok) {
        const dbgJson = await dbg.json();
        const scopes: Array<{ scope?: string; target_ids?: string[] }> = dbgJson?.data?.granular_scopes || [];
        for (const sc of scopes) {
          if (sc.scope?.includes("instagram") && Array.isArray(sc.target_ids) && sc.target_ids.length > 0) {
            const targetId = String(sc.target_ids[0]);
            const prof = await fetch(
              `${apiBase}/${targetId}?fields=id,username,profile_picture_url&access_token=${encodeURIComponent(accessToken)}`,
              { cache: "no-store" }
            );
            const profJson = prof.ok ? await prof.json() : {};
            return {
              accountId: targetId,
              username: String(profJson?.username || "Instagram"),
              avatarUrl: String(profJson?.profile_picture_url || ""),
            };
          }
        }
      }
    }
  } catch {
    // continue
  }
  return null;
}

export async function getInstagramSession(): Promise<IgAccountSession | null> {
  const conns = await getSocialConnections();
  const conn = conns["instagram-standalone"];
  if (!conn || !conn.accessToken) {
    return null;
  }
  const apiBase = conn.accessToken.startsWith("EAA")
    ? "https://graph.facebook.com/v22.0"
    : "https://graph.instagram.com/v22.0";

  let accountId = conn.accountId || "";
  let username = conn.username;
  let avatarUrl = conn.avatarUrl || "";

  if (!accountId || accountId === "instagram-standalone") {
    const resolved = await resolveIgAccountIdOnTheFly(conn.accessToken, apiBase);
    if (!resolved) return null;
    accountId = resolved.accountId;
    username = resolved.username;
    avatarUrl = resolved.avatarUrl;
    // Persist self-healed accountId in D1
    try {
      await ensureDatabase();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const database = db as any;
      await database
        .update(activeSchema.socialAccounts)
        .set({ accountId, username, avatarUrl, updatedAt: new Date().toISOString() })
        .where(eq(activeSchema.socialAccounts.platform, "instagram-standalone"));
    } catch {
      // non-fatal
    }
  }

  return {
    accountId,
    username,
    avatarUrl,
    accessToken: conn.accessToken,
    apiBase,
  };
}

export async function fetchInstagramMediaAndInsights(limit = 18): Promise<{
  connected: boolean;
  account?: { id: string; username: string; followers: number; mediaCount: number; avatarUrl: string };
  media: IgMediaItem[];
  error?: string;
}> {
  const ig = await getInstagramSession();
  if (!ig) {
    return {
      connected: false,
      media: [],
      error: "Connect your Instagram Business/Creator account in /social first.",
    };
  }

  try {
    const [profileRes, mediaRes] = await Promise.all([
      fetch(
        `${ig.apiBase}/${ig.accountId}?fields=id,username,followers_count,media_count,profile_picture_url&access_token=${encodeURIComponent(ig.accessToken)}`,
        { cache: "no-store" }
      ),
      fetch(
        `${ig.apiBase}/${ig.accountId}/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=${limit}&access_token=${encodeURIComponent(ig.accessToken)}`,
        { cache: "no-store" }
      ),
    ]);

    const profileData = profileRes.ok ? await profileRes.json() : {};
    const mediaData = mediaRes.ok ? await mediaRes.json() : { data: [] };
    const rawItems: Array<Record<string, unknown>> = Array.isArray(mediaData?.data) ? mediaData.data : [];

    const media: IgMediaItem[] = await Promise.all(
      rawItems.map(async (item) => {
        const id = String(item.id || "");
        const fallbackInsights: IgMediaInsights = {
          views: 0,
          reach: 0,
          likes: Number(item.like_count || 0),
          comments: Number(item.comments_count || 0),
          shares: 0,
          saved: 0,
          total_interactions: Number(item.like_count || 0) + Number(item.comments_count || 0),
        };
        try {
          const insRes = await fetch(
            `${ig.apiBase}/${id}/insights?metric=views,reach,likes,comments,shares,saved,total_interactions&access_token=${encodeURIComponent(ig.accessToken)}`,
            { cache: "no-store" }
          );
          if (insRes.ok) {
            const insJson = await insRes.json();
            for (const metric of insJson?.data || []) {
              const name = String(metric?.name || "") as keyof IgMediaInsights;
              const val = Number(metric?.values?.[0]?.value ?? 0);
              if (name in fallbackInsights) {
                fallbackInsights[name] = val;
              }
            }
          }
        } catch {
          // Keep basic like_count/comments_count fallback
        }
        return {
          id,
          caption: String(item.caption || ""),
          media_type: String(item.media_type || "VIDEO"),
          media_product_type: item.media_product_type ? String(item.media_product_type) : undefined,
          media_url: item.media_url ? String(item.media_url) : undefined,
          thumbnail_url: item.thumbnail_url ? String(item.thumbnail_url) : undefined,
          permalink: item.permalink ? String(item.permalink) : undefined,
          timestamp: item.timestamp ? String(item.timestamp) : undefined,
          like_count: Number(item.like_count || 0),
          comments_count: Number(item.comments_count || 0),
          insights: fallbackInsights,
        };
      })
    );

    return {
      connected: true,
      account: {
        id: ig.accountId,
        username: String(profileData?.username || ig.username),
        followers: Number(profileData?.followers_count || 0),
        mediaCount: Number(profileData?.media_count || media.length),
        avatarUrl: String(profileData?.profile_picture_url || ig.avatarUrl || ""),
      },
      media,
    };
  } catch (err: unknown) {
    return {
      connected: true,
      media: [],
      error: err instanceof Error ? err.message : "Failed to load Instagram insights",
    };
  }
}

export async function checkUserFollowsBusiness(
  ig: IgAccountSession,
  igScopedUserId: string
): Promise<{ checked: boolean; isFollower: boolean }> {
  if (!igScopedUserId) return { checked: false, isFollower: false };
  try {
    const r = await fetch(
      `${ig.apiBase}/${igScopedUserId}?fields=id,username,is_user_follow_business&access_token=${encodeURIComponent(ig.accessToken)}`,
      { cache: "no-store" }
    );
    if (!r.ok) return { checked: false, isFollower: false };
    const data = await r.json();
    if (typeof data?.is_user_follow_business === "boolean") {
      return { checked: true, isFollower: data.is_user_follow_business };
    }
    return { checked: false, isFollower: false };
  } catch {
    return { checked: false, isFollower: false };
  }
}

export async function sendInstagramMessage(
  ig: IgAccountSession,
  recipient: { comment_id: string } | { id: string },
  message: Record<string, unknown>
): Promise<{ ok: boolean; error?: string }> {
  const r = await fetch(`${ig.apiBase}/${ig.accountId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ig.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ recipient, message }),
  });
  if (!r.ok) {
    const errText = await r.text();
    return { ok: false, error: errText.slice(0, 240) };
  }
  return { ok: true };
}

export async function sendPublicCommentReply(
  ig: IgAccountSession,
  commentId: string,
  text: string
): Promise<void> {
  if (!commentId || !text.trim()) return;
  await fetch(`${ig.apiBase}/${commentId}/replies`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ig.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message: text.trim() }),
  }).catch(() => {});
}

export function buildRewardMessagePayload(rule: {
  dmText: string;
  dmButtonLabel?: string | null;
  dmButtonUrl?: string | null;
}): Record<string, unknown> {
  const label = (rule.dmButtonLabel || "").trim();
  const url = (rule.dmButtonUrl || "").trim();
  if (label && url && /^https?:\/\//i.test(url)) {
    return {
      attachment: {
        type: "template",
        payload: {
          template_type: "button",
          text: rule.dmText,
          buttons: [{ type: "web_url", url, title: label.slice(0, 20) }],
        },
      },
    };
  }
  return { text: rule.dmText };
}

export function matchesRuleKeywords(
  text: string,
  triggerType: string,
  keywordsJson: string,
  matchMode: string
): boolean {
  if (triggerType === "any_comment") return true;
  let keywords: string[] = [];
  try {
    const parsed = JSON.parse(keywordsJson || "[]");
    if (Array.isArray(parsed)) keywords = parsed.map((k) => String(k).trim().toLowerCase()).filter(Boolean);
  } catch {
    return false;
  }
  if (keywords.length === 0) return false;
  const norm = text.trim().toLowerCase();
  if (matchMode === "exact") {
    return keywords.some((kw) => norm === kw);
  }
  return keywords.some((kw) => norm.includes(kw));
}

export async function logAutoDmExecution(entry: {
  ruleId: string;
  mediaId?: string;
  senderId?: string;
  senderUsername?: string;
  triggerText?: string;
  followChecked?: boolean;
  isFollower?: boolean;
  status: "sent" | "follow_prompted" | "skipped" | "failed";
  errorMessage?: string;
}) {
  await ensureDatabase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const now = new Date().toISOString();
  await database.insert(activeSchema.autoDmLogs).values({
    id: `dm_${crypto.randomUUID().slice(0, 12)}`,
    ruleId: entry.ruleId,
    mediaId: entry.mediaId || "",
    senderId: entry.senderId || "",
    senderUsername: entry.senderUsername || "",
    triggerText: (entry.triggerText || "").slice(0, 280),
    followChecked: entry.followChecked ? 1 : 0,
    isFollower: entry.isFollower ? 1 : 0,
    status: entry.status,
    errorMessage: entry.errorMessage || "",
    createdAt: now,
  });

  if (entry.status === "sent") {
    await database
      .update(activeSchema.autoDmRules)
      .set({
        triggeredCount: sql`${activeSchema.autoDmRules.triggeredCount} + 1`,
        updatedAt: now,
      })
      .where(eq(activeSchema.autoDmRules.id, entry.ruleId));
  }
}

export async function listAutoDmRulesAndLogs() {
  await ensureDatabase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const [rules, logs] = await Promise.all([
    database.select().from(activeSchema.autoDmRules).orderBy(desc(activeSchema.autoDmRules.createdAt)),
    database.select().from(activeSchema.autoDmLogs).orderBy(desc(activeSchema.autoDmLogs.createdAt)).limit(50),
  ]);
  return { rules: rules || [], logs: logs || [] };
}
