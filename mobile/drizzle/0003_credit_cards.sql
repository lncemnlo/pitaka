PRAGMA defer_foreign_keys = ON;--> statement-breakpoint
CREATE TABLE `wallets_scratch` AS SELECT * FROM `wallets`;--> statement-breakpoint
DROP TABLE `wallets`;--> statement-breakpoint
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
	`credit_limit_centavos` integer,
	`preset_id` text,
	`card_network` text,
	`last4` text,
	CONSTRAINT "wallets_name_length" CHECK(length(trim("wallets"."name")) between 1 and 40),
	CONSTRAINT "wallets_type" CHECK("wallets"."type" in ('cash', 'ewallet', 'bank', 'other', 'credit')),
	CONSTRAINT "wallets_opening_balance" CHECK(("wallets"."type" = 'credit' and "wallets"."opening_balance_centavos" between -1000000000 and 0)
        or ("wallets"."type" <> 'credit' and "wallets"."opening_balance_centavos" between 0 and 1000000000)),
	CONSTRAINT "wallets_credit_limit" CHECK("wallets"."credit_limit_centavos" is null
        or ("wallets"."type" = 'credit' and "wallets"."credit_limit_centavos" between 1 and 1000000000)),
	CONSTRAINT "wallets_card_network" CHECK("wallets"."card_network" is null
        or ("wallets"."card_network" in ('visa', 'mastercard', 'jcb', 'amex') and "wallets"."type" in ('bank', 'credit'))),
	CONSTRAINT "wallets_last4" CHECK("wallets"."last4" is null
        or (length("wallets"."last4") = 4 and "wallets"."last4" not glob '*[^0-9]*' and "wallets"."type" in ('bank', 'credit')))
);
--> statement-breakpoint
INSERT INTO `wallets` (`id`, `name`, `type`, `color`, `icon`, `opening_balance_centavos`, `archived`, `sort_order`, `created_at`, `updated_at`, `deleted_at`, `credit_limit_centavos`, `preset_id`, `card_network`, `last4`) SELECT `id`, `name`, `type`, `color`, `icon`, `opening_balance_centavos`, `archived`, `sort_order`, `created_at`, `updated_at`, `deleted_at`, NULL, NULL, NULL, NULL FROM `wallets_scratch`;--> statement-breakpoint
DROP TABLE `wallets_scratch`;
