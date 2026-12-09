-- Custom SQL migration file, put your code below! --
UPDATE `list_item` SET `list_id` = (SELECT `id` FROM `shopping_list` WHERE `name` = 'Einkaufsliste') WHERE `list_id` IS NULL;
