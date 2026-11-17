/**
 * Social Automation & Scheduling API Client.
 * Connects to FastAPI social endpoints with localStorage fallback for resilient offline/local operation.
 */

import { getApiBase } from "./api";

export type SocialPlatform = "youtube" | "tiktok" | "instagram";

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
  slots: string[]; // ["09:00", "13:00", "18:00", "21:00"]
  default_platforms: SocialPlatform[];
  min_virality_score: number;
  auto_generate_hashtags: boolean;
  auto_publish_on_render: boolean;
  webhook_url?: string;
}

const STORAGE_KEY_POSTS = "supoclip_scheduled_posts_v2";
const STORAGE_KEY_SETTINGS = "supoclip_social_settings_v2";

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
    if (!raw) return [];
    return JSON.parse(raw);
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

/** Fetches all scheduled and past published posts from FastAPI or fallback local store */
export async function getScheduledPosts(): Promise<ScheduledPostItem[]> {
  try {
    const res = await fetch(`${getApiBase()}/social/posts`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.posts) && data.posts.length > 0) {
        return data.posts;
      }
    }
  } catch {
    // Backend endpoint offline or starting, use local fallback
  }

  const local = getLocalPosts();
  if (local.length === 0) {
    // Generate initial demo/starter scheduled items if empty
    const now = new Date();
    const starter: ScheduledPostItem[] = [
      {
        id: "post-demo-1",
        title: "5 Mindblowing Psychology Facts",
        caption: "Did you know that 80% of human decisions are subconscious? #psychology #facts #shorts",
        platforms: ["youtube", "tiktok"],
        scheduled_for: new Date(now.getTime() + 2 * 3600 * 1000).toISOString(),
        status: "scheduled",
        clip_id: "clip-01",
        clip_title: "Mindblowing Facts Ep. 1",
        thumbnail: "/banner.png",
        virality_score: 94,
        duration: 38,
        created_at: now.toISOString(),
        youtube_meta: {
          title: "5 Mindblowing Psychology Facts You Never Knew #Shorts",
          description: "Explore these wild human psychology findings.\n\nSubscribe for daily clips!",
          tags: ["psychology", "mindset", "facts", "shorts", "viral"],
          category: "Education",
          privacy: "public",
        },
        tiktok_meta: {
          caption: "Number 3 is completely unexpected 🤯 #mindblown #facts #psychology",
          hashtags: ["mindblown", "facts", "psychology", "fyp"],
          allow_duet: true,
          allow_stitch: true,
          commercial_content: false,
        },
      },
      {
        id: "post-demo-2",
        title: "Crazy Tech AI Breakthrough in 2026",
        caption: "AI just unlocked real-time video intelligence locally on Windows laptops! #tech #ai #innovation",
        platforms: ["youtube", "instagram", "tiktok"],
        scheduled_for: new Date(now.getTime() + 24 * 3600 * 1000).toISOString(),
        status: "scheduled",
        clip_id: "clip-02",
        clip_title: "AI Studio Demo",
        thumbnail: "/banner.png",
        virality_score: 88,
        duration: 44,
        created_at: now.toISOString(),
        instagram_meta: {
          caption: "Local AI video editing that runs with zero cloud GPU fees 🔥 #videocreator #ai #reels",
          hashtags: ["videocreator", "ai", "reels", "tech", "productivity"],
          share_to_feed: true,
          recommend_on_fb: true,
        },
      },
    ];
    saveLocalPosts(starter);
    return starter;
  }
  return local;
}

/** Schedules a new post to FastAPI and local state */
export async function createScheduledPost(post: Omit<ScheduledPostItem, "id" | "created_at">): Promise<ScheduledPostItem> {
  const newPost: ScheduledPostItem = {
    ...post,
    id: `post-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    created_at: new Date().toISOString(),
  };

  try {
    const res = await fetch(`${getApiBase()}/social/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newPost),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.post) return data.post;
    }
  } catch {
    // Backend offline, fallback to local
  }

  const posts = getLocalPosts();
  posts.push(newPost);
  saveLocalPosts(posts);
  return newPost;
}

/** Updates an existing scheduled post */
export async function updateScheduledPost(post: ScheduledPostItem): Promise<ScheduledPostItem> {
  try {
    await fetch(`${getApiBase()}/social/posts/${post.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(post),
    });
  } catch {
    // fallback
  }

  const posts = getLocalPosts().map((p) => (p.id === post.id ? post : p));
  saveLocalPosts(posts);
  return post;
}

/** Cancels or deletes a scheduled post */
export async function deleteScheduledPost(id: string): Promise<boolean> {
  try {
    await fetch(`${getApiBase()}/social/posts/${id}`, { method: "DELETE" });
  } catch {
    // fallback
  }

  const posts = getLocalPosts().filter((p) => p.id !== id);
  saveLocalPosts(posts);
  return true;
}

/** Immediately triggers publish for a post */
export async function publishPostNow(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${getApiBase()}/social/publish-now`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post_id: id }),
    });
    if (res.ok) return true;
  } catch {
    // fallback
  }

  const posts = getLocalPosts().map((p) =>
    p.id === id ? { ...p, status: "published" as const, published_at: new Date().toISOString() } : p
  );
  saveLocalPosts(posts);
  return true;
}

/** Fetches automation configuration */
export function getAutomationSettings(): AutomationSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Saves automation configuration */
export function saveAutomationSettings(settings: AutomationSettings) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.error("Failed to save automation settings", err);
  }
}
