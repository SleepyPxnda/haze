INSERT INTO `product_place` (`store_id`, `product_id`, `shelf_id`, `side`, `part`, `created_at`)
SELECT `o`.`store_id`, `o`.`product_id`, `o`.`shelf_id`, `o`.`side`, `o`.`part`, `o`.`created_at`
FROM `override` `o`
WHERE NOT EXISTS (
  SELECT 1 FROM `product_unavailable` `pu` WHERE `pu`.`store_id` = `o`.`store_id` AND `pu`.`product_id` = `o`.`product_id`
);
--> statement-breakpoint
INSERT INTO `product_place` (`store_id`, `product_id`, `shelf_id`, `side`, `part`, `created_at`)
SELECT `p`.`store_id`, `pr`.`id`, `p`.`shelf_id`, `p`.`side`, `p`.`part`, `p`.`created_at`
FROM `placement` `p`
JOIN `product` `pr` ON `pr`.`category_id` = `p`.`category_id`
WHERE NOT EXISTS (
  SELECT 1 FROM `product_place` `pp` WHERE `pp`.`store_id` = `p`.`store_id` AND `pp`.`product_id` = `pr`.`id`
)
AND NOT EXISTS (
  SELECT 1 FROM `product_unavailable` `pu` WHERE `pu`.`store_id` = `p`.`store_id` AND `pu`.`product_id` = `pr`.`id`
);
