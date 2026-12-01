CREATE TABLE `guardians` (
	`owner` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`share_phone` integer DEFAULT 0 NOT NULL,
	`share_email` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `organization_settings` (
	`owner` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`instagram` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`contact` text DEFAULT '' NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `pets` ADD `tag_enabled` integer DEFAULT 0 NOT NULL;