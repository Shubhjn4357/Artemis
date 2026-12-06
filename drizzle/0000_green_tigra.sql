CREATE TABLE `clips` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`filename` text NOT NULL,
	`path` text NOT NULL,
	`duration` real DEFAULT 0 NOT NULL,
	`virality_score` real DEFAULT 85 NOT NULL,
	`hook_title` text NOT NULL,
	`transcript` text DEFAULT '',
	`words_json` text,
	`viral_rationale_json` text,
	`thumbnail_url` text,
	`type` text DEFAULT 'standard',
	`aspect_ratio` text DEFAULT '9:16',
	`caption_style_json` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`title` text NOT NULL,
	`source` text NOT NULL,
	`source_path` text NOT NULL,
	`video_type` text DEFAULT 'talking_head',
	`aspect_ratio` text DEFAULT '9:16',
	`status` text DEFAULT 'pending' NOT NULL,
	`duration` real DEFAULT 0,
	`progress` real DEFAULT 0,
	`progress_message` text DEFAULT '',
	`thumbnail_url` text,
	`clips_count` integer DEFAULT 0,
	`metadata_json` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `queue_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text,
	`type` text DEFAULT 'long_to_shorts' NOT NULL,
	`title` text DEFAULT 'AI Video Reel Processing' NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`priority` integer DEFAULT 0,
	`progress` real DEFAULT 0,
	`stage` text DEFAULT 'initializing',
	`current_step` integer DEFAULT 0,
	`total_steps` integer DEFAULT 8,
	`message` text DEFAULT 'Enqueued in task scheduler',
	`params_json` text,
	`result_json` text,
	`error` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `scheduled_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`task_type` text DEFAULT 'upload_drive' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`storage_provider` text DEFAULT 'drive' NOT NULL,
	`target_platform` text DEFAULT 'none' NOT NULL,
	`payload_json` text DEFAULT '{}',
	`retry_count` integer DEFAULT 0 NOT NULL,
	`max_retries` integer DEFAULT 5 NOT NULL,
	`next_run_at` text NOT NULL,
	`last_error` text,
	`result_json` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_unique` ON `sessions` (`token`);--> statement-breakpoint
CREATE TABLE `social_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`platform` text NOT NULL,
	`username` text NOT NULL,
	`account_id` text,
	`avatar_url` text,
	`access_token` text,
	`refresh_token` text,
	`token_expires_at` integer,
	`is_connected` integer DEFAULT 1,
	`scopes_json` text,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `social_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`clip_id` text,
	`platform` text NOT NULL,
	`title` text NOT NULL,
	`caption` text DEFAULT '',
	`scheduled_for` text,
	`status` text DEFAULT 'draft',
	`post_url` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`password_hash` text NOT NULL,
	`avatar_url` text,
	`role` text DEFAULT 'user' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);