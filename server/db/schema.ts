import { sql } from 'drizzle-orm'
import { integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const user = sqliteTable('user', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
})

export const category = sqliteTable('category', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, table => [
  uniqueIndex('category_name_unique').on(sql`lower(${table.name})`),
])

export const product = sqliteTable('product', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  categoryId: integer('category_id').references(() => category.id, { onDelete: 'set null' }),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, table => [
  uniqueIndex('product_name_unique').on(sql`lower(${table.name})`),
])

export const store = sqliteTable('store', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  columns: integer('columns').notNull().default(30),
  rows: integer('rows').notNull().default(20),
  entranceX: integer('entrance_x'),
  entranceY: integer('entrance_y'),
  checkoutX: integer('checkout_x'),
  checkoutY: integer('checkout_y'),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, table => [
  uniqueIndex('store_name_unique').on(sql`lower(${table.name})`),
])

export const shelf = sqliteTable('shelf', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  storeId: integer('store_id').notNull().references(() => store.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  x: integer('x').notNull(),
  y: integer('y').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
})

export const wall = sqliteTable('wall', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  storeId: integer('store_id').notNull().references(() => store.id, { onDelete: 'cascade' }),
  x: integer('x').notNull(),
  y: integer('y').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
})

export const placement = sqliteTable('placement', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  storeId: integer('store_id').notNull().references(() => store.id, { onDelete: 'cascade' }),
  categoryId: integer('category_id').notNull().references(() => category.id, { onDelete: 'cascade' }),
  shelfId: integer('shelf_id').notNull().references(() => shelf.id, { onDelete: 'cascade' }),
  side: text('side', { enum: ['top', 'bottom', 'left', 'right'] }).notNull(),
  part: integer('part').notNull(),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, table => [
  uniqueIndex('placement_store_id_category_id_unique').on(table.storeId, table.categoryId),
])

export const override = sqliteTable('override', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  storeId: integer('store_id').notNull().references(() => store.id, { onDelete: 'cascade' }),
  productId: integer('product_id').notNull().references(() => product.id, { onDelete: 'cascade' }),
  shelfId: integer('shelf_id').notNull().references(() => shelf.id, { onDelete: 'cascade' }),
  side: text('side', { enum: ['top', 'bottom', 'left', 'right'] }).notNull(),
  part: integer('part').notNull(),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, table => [
  uniqueIndex('override_store_id_product_id_unique').on(table.storeId, table.productId),
])

export const productUnavailable = sqliteTable('product_unavailable', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('product_id').notNull().references(() => product.id, { onDelete: 'cascade' }),
  storeId: integer('store_id').notNull().references(() => store.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, table => [
  uniqueIndex('product_unavailable_product_id_store_id_unique').on(table.productId, table.storeId),
])

export const shelfSide = sqliteTable('shelf_side', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  shelfId: integer('shelf_id').notNull().references(() => shelf.id, { onDelete: 'cascade' }),
  side: text('side', { enum: ['top', 'bottom', 'left', 'right'] }).notNull(),
  parts: integer('parts').notNull(),
}, table => [
  uniqueIndex('shelf_side_shelf_id_side_unique').on(table.shelfId, table.side),
])

export const shoppingList = sqliteTable('shopping_list', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  lastStoreId: integer('last_store_id').references(() => store.id, { onDelete: 'set null' }),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
}, table => [
  uniqueIndex('shopping_list_name_unique').on(sql`lower(${table.name})`),
])

export const listItem = sqliteTable('list_item', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  listId: integer('list_id').notNull().references(() => shoppingList.id, { onDelete: 'cascade' }),
  productId: integer('product_id').notNull().references(() => product.id, { onDelete: 'cascade' }),
  quantity: real('quantity').notNull().default(1),
  unit: text('unit', { enum: ['g', 'kg', 'ml', 'l', 'pack'] }),
  checked: integer('checked', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  checkedAt: text('checked_at'),
  skippedOn: text('skipped_on'),
}, table => [
  uniqueIndex('list_item_list_id_product_id_unique').on(table.listId, table.productId),
])
