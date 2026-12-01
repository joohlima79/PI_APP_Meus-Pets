CREATE TABLE `catalog_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`species` text NOT NULL,
	`breed` text NOT NULL,
	`age` text NOT NULL,
	`sex` text NOT NULL,
	`size` text NOT NULL,
	`personality` text NOT NULL,
	`description` text NOT NULL,
	`photo_key` text,
	`photo_asset` text,
	`position` text DEFAULT '50% 50%' NOT NULL,
	`credit` text DEFAULT '' NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`deleted` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "ck_catalog_species" CHECK("catalog_entries"."species" IN ('CAO','GATO','OUTRO')),
	CONSTRAINT "ck_catalog_photo" CHECK("catalog_entries"."photo_key" IS NOT NULL OR "catalog_entries"."photo_asset" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX `idx_catalog_visible` ON `catalog_entries` (`deleted`,`created_at`);