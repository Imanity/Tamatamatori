CREATE TABLE `shot_libraries` (
	`user_id` text PRIMARY KEY NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`library_json` text NOT NULL,
	`updated_at` text NOT NULL
);
