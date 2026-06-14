CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer DEFAULT 1 NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `idx_categories_user_deleted` ON `categories` (`user_id`,`deleted_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer DEFAULT 1 NOT NULL,
	`category_id` integer NOT NULL,
	`scene_id` text NOT NULL,
	`planned_duration_seconds` integer,
	`actual_duration_seconds` integer,
	`start_at` integer NOT NULL,
	`end_at` integer,
	`status` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sessions_status_check" CHECK("sessions"."status" IN ('running', 'completed', 'abandoned'))
);
--> statement-breakpoint
CREATE INDEX `idx_sessions_start_at` ON `sessions` (`start_at`);--> statement-breakpoint
CREATE INDEX `idx_sessions_category_start` ON `sessions` (`category_id`,`start_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_active_session` ON `sessions` (`user_id`) WHERE status = 'running';