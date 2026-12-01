CREATE TABLE `care` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`pet_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`value` integer,
	`next_at` text,
	`frequency` integer,
	`active` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`pet_id`) REFERENCES `pets`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ck_kind" CHECK("care"."kind" IN ('WEIGHT','VACCINE','REMINDER')),
	CONSTRAINT "ck_frequency" CHECK("care"."kind" != 'REMINDER' OR ("care"."frequency" BETWEEN 1 AND 8760 AND "care"."next_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX `idx_care_owner_date` ON `care` (`owner`,`date`);--> statement-breakpoint
CREATE INDEX `idx_care_pet` ON `care` (`pet_id`);--> statement-breakpoint
CREATE TABLE `interests` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`pet_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uk_interest_owner_pet` ON `interests` (`owner`,`pet_id`);--> statement-breakpoint
CREATE TABLE `pets` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`species` text NOT NULL,
	`breed` text DEFAULT 'Sem raça definida' NOT NULL,
	`age_months` integer,
	`weight_grams` integer,
	`weight_date` text,
	`photo_key` text,
	`tag` text NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "ck_weight_positive" CHECK("pets"."weight_grams" IS NULL OR "pets"."weight_grams" > 0),
	CONSTRAINT "ck_species" CHECK("pets"."species" IN ('CAO','GATO','OUTRO'))
);
--> statement-breakpoint
CREATE INDEX `idx_pets_owner` ON `pets` (`owner`);--> statement-breakpoint
CREATE UNIQUE INDEX `uk_pets_tag` ON `pets` (`tag`);