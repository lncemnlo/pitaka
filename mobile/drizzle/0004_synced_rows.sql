CREATE TABLE `synced_rows` (
	`table_name` text NOT NULL,
	`id` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`table_name`, `id`)
);
