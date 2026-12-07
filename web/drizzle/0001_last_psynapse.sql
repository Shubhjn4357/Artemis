CREATE TABLE `auto_dm_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`rule_id` text NOT NULL,
	`media_id` text DEFAULT '',
	`sender_id` text DEFAULT '',
	`sender_username` text DEFAULT '',
	`trigger_text` text DEFAULT '',
	`follow_checked` integer DEFAULT 0 NOT NULL,
	`is_follower` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'sent' NOT NULL,
	`error_message` text DEFAULT '',
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `auto_dm_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`media_id` text DEFAULT 'ALL' NOT NULL,
	`media_title` text DEFAULT '',
	`media_thumbnail` text DEFAULT '',
	`trigger_type` text DEFAULT 'keyword_comment' NOT NULL,
	`keywords_json` text DEFAULT '[]' NOT NULL,
	`match_mode` text DEFAULT 'contains' NOT NULL,
	`require_follow` integer DEFAULT 0 NOT NULL,
	`follow_prompt_text` text DEFAULT 'Hey! Please follow our page first, then tap ''I''m Following'' below to unlock your link.',
	`public_reply_enabled` integer DEFAULT 0 NOT NULL,
	`public_reply_variations_json` text DEFAULT '[]',
	`dm_text` text NOT NULL,
	`dm_button_label` text DEFAULT '',
	`dm_button_url` text DEFAULT '',
	`is_active` integer DEFAULT 1 NOT NULL,
	`triggered_count` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
