import { client } from "./client";

/**
 * Artemis Studio Self-Healing Database Bootstrapper.
 * Automatically provisions tables on initial boot so developers and CI/CD pipelines
 * require zero manual migrations or database provisioning steps.
 */

let isInitialized = false;

export async function ensureDatabase(): Promise<void> {
  if (isInitialized) return;

  const createTableStatements = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );`,
    `CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL,
      source TEXT NOT NULL,
      source_path TEXT NOT NULL,
      video_type TEXT DEFAULT 'talking_head',
      aspect_ratio TEXT DEFAULT '9:16',
      status TEXT NOT NULL DEFAULT 'pending',
      duration REAL DEFAULT 0,
      progress REAL DEFAULT 0,
      progress_message TEXT DEFAULT '',
      thumbnail_url TEXT,
      clips_count INTEGER DEFAULT 0,
      metadata_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );`,
    `CREATE TABLE IF NOT EXISTS clips (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      path TEXT NOT NULL,
      duration REAL NOT NULL DEFAULT 0,
      virality_score REAL NOT NULL DEFAULT 85,
      hook_title TEXT NOT NULL,
      transcript TEXT DEFAULT '',
      words_json TEXT,
      viral_rationale_json TEXT,
      thumbnail_url TEXT,
      type TEXT DEFAULT 'standard',
      aspect_ratio TEXT DEFAULT '9:16',
      caption_style_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );`,
    `CREATE TABLE IF NOT EXISTS queue_jobs (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      type TEXT NOT NULL DEFAULT 'long_to_shorts',
      title TEXT NOT NULL DEFAULT 'AI Video Reel Processing',
      status TEXT NOT NULL DEFAULT 'queued',
      priority INTEGER DEFAULT 0,
      progress REAL DEFAULT 0,
      stage TEXT DEFAULT 'initializing',
      current_step INTEGER DEFAULT 0,
      total_steps INTEGER DEFAULT 8,
      message TEXT DEFAULT 'Enqueued in task scheduler',
      params_json TEXT,
      result_json TEXT,
      error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );`,
    `CREATE TABLE IF NOT EXISTS social_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      platform TEXT NOT NULL,
      username TEXT NOT NULL,
      account_id TEXT,
      avatar_url TEXT,
      access_token TEXT,
      refreshToken TEXT,
      token_expires_at INTEGER,
      is_connected INTEGER DEFAULT 1,
      scopes_json TEXT,
      updated_at TEXT NOT NULL
    );`,
    `CREATE TABLE IF NOT EXISTS social_posts (
      id TEXT PRIMARY KEY,
      clip_id TEXT,
      platform TEXT NOT NULL,
      title TEXT NOT NULL,
      caption TEXT DEFAULT '',
      scheduled_for TEXT,
      status TEXT DEFAULT 'draft',
      post_url TEXT,
      created_at TEXT NOT NULL
    );`,
    `CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );`,
  ];

  if (!client) {
    return;
  }

  for (const stmt of createTableStatements) {
    try {
      await client.execute(stmt);
    } catch (err) {
      console.error("Failed to execute migration statement:", err);
    }
  }

  // Auto-cancel orphaned tasks and jobs from prior sessions upon server boot
  try {
    await client.execute(`
      UPDATE projects 
      SET status = 'cancelled', 
          progress_message = 'Auto-cancelled: server was closed or restarted' 
      WHERE status IN ('processing', 'pending', 'queued');
    `);
    await client.execute(`
      UPDATE queue_jobs 
      SET status = 'cancelled', 
          message = 'Auto-cancelled: server was closed or restarted' 
      WHERE status IN ('processing', 'pending', 'queued', 'running');
    `);
  } catch {
    // Best-effort cleanup
  }

  isInitialized = true;
}
