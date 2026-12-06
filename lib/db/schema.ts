import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

/**
 * Artemis Studio Database Schema (SQLite / LibSQL & Neon compatible definitions)
 */

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  avatarUrl: text("avatar_url"),
  role: text("role").default("user").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: integer("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  title: text("title").notNull(),
  source: text("source").notNull(),
  sourcePath: text("source_path").notNull(),
  videoType: text("video_type").default("talking_head"),
  aspectRatio: text("aspect_ratio").default("9:16"),
  status: text("status").default("pending").notNull(),
  duration: real("duration").default(0),
  progress: real("progress").default(0),
  progressMessage: text("progress_message").default(""),
  thumbnailUrl: text("thumbnail_url"),
  clipsCount: integer("clips_count").default(0),
  metadataJson: text("metadata_json"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const clips = sqliteTable("clips", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  path: text("path").notNull(),
  duration: real("duration").default(0).notNull(),
  viralityScore: real("virality_score").default(85).notNull(),
  hookTitle: text("hook_title").notNull(),
  transcript: text("transcript").default(""),
  wordsJson: text("words_json"),
  viralRationaleJson: text("viral_rationale_json"),
  thumbnailUrl: text("thumbnail_url"),
  type: text("type").default("standard"),
  aspectRatio: text("aspect_ratio").default("9:16"),
  captionStyleJson: text("caption_style_json"),
  createdAt: text("created_at").notNull(),
});

export const queueJobs = sqliteTable("queue_jobs", {
  id: text("id").primaryKey(),
  projectId: text("project_id"),
  type: text("type").notNull().default("long_to_shorts"),
  title: text("title").notNull().default("AI Video Reel Processing"),
  status: text("status").notNull().default("queued"),
  priority: integer("priority").default(0),
  progress: real("progress").default(0),
  stage: text("stage").default("initializing"),
  currentStep: integer("current_step").default(0),
  totalSteps: integer("total_steps").default(8),
  message: text("message").default("Enqueued in task scheduler"),
  paramsJson: text("params_json"),
  resultJson: text("result_json"),
  error: text("error"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const socialAccounts = sqliteTable("social_accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  platform: text("platform").notNull(),
  username: text("username").notNull(),
  accountId: text("account_id"),
  avatarUrl: text("avatar_url"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  tokenExpiresAt: integer("token_expires_at"),
  isConnected: integer("is_connected").default(1),
  scopesJson: text("scopes_json"),
  updatedAt: text("updated_at").notNull(),
});

export const socialPosts = sqliteTable("social_posts", {
  id: text("id").primaryKey(),
  clipId: text("clip_id"),
  platform: text("platform").notNull(),
  title: text("title").notNull(),
  caption: text("caption").default(""),
  scheduledFor: text("scheduled_for"),
  status: text("status").default("draft"),
  postUrl: text("post_url"),
  createdAt: text("created_at").notNull(),
});

export const systemSettings = sqliteTable("system_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const scheduledTasks = sqliteTable("scheduled_tasks", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  taskType: text("task_type").notNull().default("upload_drive"), // upload_drive | publish_social | render_video | sync_backend
  status: text("status").notNull().default("pending"), // pending | running | completed | rescheduled | failed
  storageProvider: text("storage_provider").notNull().default("drive"), // drive | backend
  targetPlatform: text("target_platform").notNull().default("none"), // none | youtube | instagram | tiktok | drive
  payloadJson: text("payload_json").default("{}"),
  retryCount: integer("retry_count").notNull().default(0),
  maxRetries: integer("max_retries").notNull().default(5),
  nextRunAt: text("next_run_at").notNull(),
  lastError: text("last_error"),
  resultJson: text("result_json"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const autoDmRules = sqliteTable("auto_dm_rules", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  mediaId: text("media_id").notNull().default("ALL"),
  mediaTitle: text("media_title").default(""),
  mediaThumbnail: text("media_thumbnail").default(""),
  triggerType: text("trigger_type").notNull().default("keyword_comment"),
  keywordsJson: text("keywords_json").notNull().default("[]"),
  matchMode: text("match_mode").notNull().default("contains"),
  requireFollow: integer("require_follow").notNull().default(0),
  followPromptText: text("follow_prompt_text").default("Hey! Please follow our page first, then tap 'I'm Following' below to unlock your link."),
  publicReplyEnabled: integer("public_reply_enabled").notNull().default(0),
  publicReplyVariationsJson: text("public_reply_variations_json").default("[]"),
  dmText: text("dm_text").notNull(),
  dmButtonLabel: text("dm_button_label").default(""),
  dmButtonUrl: text("dm_button_url").default(""),
  isActive: integer("is_active").notNull().default(1),
  triggeredCount: integer("triggered_count").notNull().default(0),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const autoDmLogs = sqliteTable("auto_dm_logs", {
  id: text("id").primaryKey(),
  ruleId: text("rule_id").notNull(),
  mediaId: text("media_id").default(""),
  senderId: text("sender_id").default(""),
  senderUsername: text("sender_username").default(""),
  triggerText: text("trigger_text").default(""),
  followChecked: integer("follow_checked").notNull().default(0),
  isFollower: integer("is_follower").notNull().default(0),
  status: text("status").notNull().default("sent"),
  errorMessage: text("error_message").default(""),
  createdAt: text("created_at").notNull(),
});
