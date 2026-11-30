CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`icon` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	CONSTRAINT "categories_name_length" CHECK(length(trim("categories"."name")) between 1 and 30),
	CONSTRAINT "categories_kind" CHECK("categories"."kind" in ('expense', 'income'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_kind_name_unique` ON `categories` (`kind`,lower("name")) WHERE "categories"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`amount_centavos` integer NOT NULL,
	`wallet_id` text NOT NULL,
	`to_wallet_id` text,
	`category_id` text,
	`note` text,
	`occurred_at` integer NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`bill_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`wallet_id`) REFERENCES `wallets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_wallet_id`) REFERENCES `wallets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "transactions_amount" CHECK("transactions"."amount_centavos" > 0 and "transactions"."amount_centavos" <= 1000000000),
	CONSTRAINT "transactions_shape" CHECK(("transactions"."type" in ('expense', 'income') and "transactions"."category_id" is not null and "transactions"."to_wallet_id" is null)
        or ("transactions"."type" = 'transfer' and "transactions"."category_id" is null and "transactions"."to_wallet_id" is not null and "transactions"."to_wallet_id" <> "transactions"."wallet_id")),
	CONSTRAINT "transactions_note_length" CHECK("transactions"."note" is null or length("transactions"."note") <= 200)
);
--> statement-breakpoint
CREATE INDEX `transactions_occurred_at_idx` ON `transactions` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `transactions_wallet_idx` ON `transactions` (`wallet_id`);--> statement-breakpoint
CREATE INDEX `transactions_to_wallet_idx` ON `transactions` (`to_wallet_id`);--> statement-breakpoint
CREATE INDEX `transactions_category_idx` ON `transactions` (`category_id`);--> statement-breakpoint
CREATE INDEX `transactions_updated_at_idx` ON `transactions` (`updated_at`);--> statement-breakpoint
CREATE TABLE `wallets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`color` text NOT NULL,
	`icon` text NOT NULL,
	`opening_balance_centavos` integer DEFAULT 0 NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	CONSTRAINT "wallets_name_length" CHECK(length(trim("wallets"."name")) between 1 and 40),
	CONSTRAINT "wallets_type" CHECK("wallets"."type" in ('cash', 'ewallet', 'bank', 'other')),
	CONSTRAINT "wallets_opening_balance" CHECK("wallets"."opening_balance_centavos" between 0 and 1000000000)
);
