CREATE TABLE `shelf` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`store_id` integer NOT NULL,
	`name` text NOT NULL,
	`x` integer NOT NULL,
	`y` integer NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `store`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `shelf_side` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`shelf_id` integer NOT NULL,
	`side` text NOT NULL,
	`parts` integer NOT NULL,
	FOREIGN KEY (`shelf_id`) REFERENCES `shelf`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shelf_side_shelf_id_side_unique` ON `shelf_side` (`shelf_id`,`side`);--> statement-breakpoint
ALTER TABLE `store` ADD `columns` integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `store` ADD `rows` integer DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE `store` ADD `entrance_x` integer;--> statement-breakpoint
ALTER TABLE `store` ADD `entrance_y` integer;--> statement-breakpoint
ALTER TABLE `store` ADD `checkout_x` integer;--> statement-breakpoint
ALTER TABLE `store` ADD `checkout_y` integer;