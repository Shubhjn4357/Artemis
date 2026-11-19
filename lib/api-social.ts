/**
 * Social Automation & Scheduling API Client.
 * Connects to FastAPI social endpoints with localStorage fallback for resilient offline operation.
 */

import { getApiBase } from "./api";

export type SocialPlatform = "youtube" | "tiktok" | "instagram";

export interface SocialConnection {
  id: string;
  platform: SocialPlatform | "twitter" | "linkedin";
  account_name: string;
  account_id?: string;
  auto_publish: boolean;
  connected_at: string;
  status: "active" | "disconnected";
  custom_title_template?: string;
  custom_caption_template?: string;
  custom_tags?: string[];
  privacy?: "public" | "unlisted" | "private";
  inherit_defaults: boolean;
}

export interface ScheduledPostItem {
  id: string;
  title: string;
  caption: string;
  platforms: SocialPlatform[];
  scheduled_for: string; // ISO 8601
  status: "scheduled" | "queued" | "publishing" | "published" | "failed";
  clip_id: string;
  clip_title?: string;
  thumbnail: string;
  virality_score?: number;
  duration?: number;
  created_at: string;
  youtube_meta?: {
    title: string;
    description: string;
    tags: string[];
    category: string;
    privacy: "public" | "unlisted" | "private";
  };
  tiktok_meta?: {
    caption: string;
    hashtags: string[];
    allow_duet: boolean;
    allow_stitch: boolean;
    commercial_content: boolean;
  };
  instagram_meta?: {
    caption: string;
    hashtags: string[];
    share_to_feed: boolean;
    recommend_on_fb: boolean;
  };
}

export interface AutomationSettings {
  auto_schedule_enabled: boolean;
  slots: string[];
  default_platforms: SocialPlatform[];
  min_virality_score: number;
  auto_generate_hashtags: boolean;
  auto_publish_on_render: boolean;
  webhook_url?: string;
}

const STORAGE_KEY_POSTS = "supoclip_scheduled_posts_v2";
const STORAGE_KEY_SETTINGS = "supoclip_social_settings_v2";
const STORAGE_KEY_CONNS = "supoclip_social_conns_v2";

const DEFAULT_SETTINGS: AutomationSettings = {
  auto_schedule_enabled: true,
  slots: ["10:00", "14:30", "19:00", "21:30"],
  default_platforms: ["youtube", "tiktok", "instagram"],
  min_virality_score: 75,
  auto_generate_hashtags: true,
  auto_publish_on_render: false,
};

function getLocalPosts(): ScheduledPostItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_POSTS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalPosts(posts: ScheduledPostItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_POSTS, JSON.stringify(posts));
  } catch (err) {
    console.error("Failed to save posts to localStorage", err);
  }
}

/** Fetches all connected social accounts from FastAPI or local fallback */
export async function getSocialConnections(): Promise<SocialConnection[]> {
  try {
    const res = await fetch(`${getApiBase()}/social/connections`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.connections) && data.connections.length > 0) {
        return data.connections;
      }
    }
  } catch {}
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONNS);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [
    {
      id: "conn_yt_default",
      platform: "youtube",
      account_name: "Viral Shorts Official",
      account_id: "@ViralShortsHQ",
      auto_publish: true,
      connected_at: new Date().toISOString(),
      status: "active",
      inherit_defaults: true,
    },
  ];
}

/** Connects a new social account handle */
export async function connectSocialAccount(data: {
  platform: string;
  account_name: string;
  auto_publish?: boolean;
}): Promise<SocialConnection> {
  const newConn: SocialConnection = {
    id: `conn_${data.platform}_${Date.now().toString(36)}`,
    platform: data.platform as any,
    account_name: data.account_name,
    account_id: `@${data.account_name.replace(/^@/, "")}`,
    auto_publish: data.auto_publish ?? true,
    connected_at: new Date().toISOString(),
    status: "active",
    inherit_defaults: true,
  };
  try {
    const res = await fetch(`${getApiBase()}/social/connect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.connection) return json.connection;
    }
  } catch {}
  const cur = await getSocialConnections();
  const next = [...cur.filter((c) => c.platform !== data.platform), newConn];
  if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY_CONNS, JSON.stringify(next));
  return newConn;
}

/** Disconnects a social account handle */
export async function disconnectSocialAccount(connId: string): Promise<boolean> {
  try {
    await fetch(`${getApiBase()}/social/connections/${connId}`, { method: "DELETE" });
  } catch {}
  const cur = await getSocialConnections();
  const next = cur.filter((c) => c.id !== connId);
  if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY_CONNS, JSON.stringify(next));
  return true;
}

/** Updates per-platform customized templates */
export async function customizeSocialConnection(
  connId: string,
  data: Partial<SocialConnection>
): Promise<SocialConnection> {
  try {
    const res = await fetch(`${getApiBase()}/social/connections/${connId}/customize`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.connection) return json.connection;
    }
  } catch {}
  const cur = await getSocialConnections();
  const next = cur.map((c) => (c.id === connId ? { ...c, ...data } : c));
  if (typeof window !== "undefined") localStorage.setItem(STORAGE_KEY_CONNS, JSON.stringify(next));
  return next.find((c) => c.id === connId)!;
}

/** Fetches scheduled posts */
export async function getScheduledPosts(): Promise<ScheduledPostItem[]> {
  try {
    const res = await fetch(`${getApiBase()}/social/posts`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.posts) && data.posts.length > 0) return data.posts;
    }
  } catch {}

  const local = getLocalPosts();
  if (local.length === 0) {
    const now = new Date();
    const starter: ScheduledPostItem[] = [
      {
        id: "post-demo-1",
        title: "5 Mindblowing Psychology Facts",
        caption: "Did you know that 80% of human decisions are subconscious? #psychology #shorts",
        platforms: ["youtube", "tiktok"],
        scheduled_for: new Date(now.getTime() + 2 * 3600 * 1000).toISOString(),
        status: "scheduled",
        clip_id: "clip-01",
        thumbnail: "/banner.png",
        virality_score: 94,
        duration: 38,
        created_at: now.toISOString(),
      },
    ];
    saveLocalPosts(starter);
    return starter;
  }
  return local;
}

export async function createScheduledPost(post: Omit<ScheduledPostItem, "id" | "created_at">): Promise<ScheduledPostItem> {
  const newPost: ScheduledPostItem = {
    ...post,
    id: `post-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    created_at: new Date().toISOString(),
  };
  try {
    await fetch(`${getApiBase()}/social/posts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clip_id: newPost.clip_id,
        platform: newPost.platforms[0] || "youtube",
        title: newPost.title,
        caption: newPost.caption,
        scheduled_time: newPost.scheduled_for,
      }),
    });
  } catch {}
  const posts = getLocalPosts();
  posts.push(newPost);
  saveLocalPosts(posts);
  return newPost;
}

export async function updateScheduledPost(post: ScheduledPostItem): Promise<ScheduledPostItem> {
  const posts = getLocalPosts().map((p) => (p.id === post.id ? post : p));
  saveLocalPosts(posts);
  return post;
}

export async function deleteScheduledPost(id: string): Promise<boolean> {
  try {
    await fetch(`${getApiBase()}/social/posts/${id}`, { method: "DELETE" });
  } catch {}
  const posts = getLocalPosts().filter((p) => p.id !== id);
  saveLocalPosts(posts);
  return true;
}

export async function publishPostNow(id: string): Promise<boolean> {
  const posts = getLocalPosts().map((p) =>
    p.id === id ? { ...p, status: "published" as const, published_at: new Date().toISOString() } : p
  );
  saveLocalPosts(posts);
  return true;
}

export function getAutomationSettings(): AutomationSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAutomationSettings(settings: AutomationSettings) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.error("Failed to save automation settings", err);
  }
}
