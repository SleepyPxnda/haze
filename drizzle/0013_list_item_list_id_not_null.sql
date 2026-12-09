PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_list_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`list_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`quantity` real DEFAULT 1 NOT NULL,
	`unit` text,
	`checked` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`checked_at` text,
	`skipped_on` text,
	FOREIGN KEY (`list_id`) REFERENCES `shopping_list`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_list_item`("id", "list_id", "product_id", "quantity", "unit", "checked", "created_at", "checked_at", "skipped_on") SELECT "id", "list_id", "product_id", "quantity", "unit", "checked", "created_at", "checked_at", "skipped_on" FROM `list_item`;--> statement-breakpoint
DROP TABLE `list_item`;--> statement-breakpoint
ALTER TABLE `__new_list_item` RENAME TO `list_item`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `list_item_list_id_product_id_unique` ON `list_item` (`list_id`,`product_id`);