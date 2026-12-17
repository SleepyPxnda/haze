import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listItem, product, productPlace, productUnavailable, shelf, shoppingList, store } from '../server/db/schema'

const addProductPlaceTag = '0015_add_product_place'

let directory: string
let databasePath: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-product-place-'))
  databasePath = join(directory, 'test.db')
})

afterEach(() => {
  rmSync(directory, { recursive: true, force: true })
})

async function openDatabase() {
  const client = createClient({ url: `file:${databasePath}` })
  await client.execute('PRAGMA foreign_keys = ON')
  return { client, db: drizzle(client) }
}

async function migrateUpTo(client: ReturnType<typeof createClient>, db: ReturnType<typeof drizzle>, tag: string) {
  const { cpSync, readFileSync, writeFileSync } = await import('node:fs')
  const folder = join(directory, `migrations-before-${tag}`)
  cpSync(resolve(process.cwd(), 'drizzle'), folder, { recursive: true })
  const journalPath = join(folder, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { idx: number, tag: string }[] }
  const cutoffIndex = journal.entries.findIndex(entry => entry.tag === tag)
  journal.entries = journal.entries.slice(0, cutoffIndex)
  writeFileSync(journalPath, JSON.stringify(journal))
  await migrate(db, { migrationsFolder: folder })
  void client
}

describe('product_place migration', () => {
  it('converts a category placement into a place for every product of that category, unless an exception wins, and loses nothing', async () => {
    const { client, db } = await openDatabase()
    await migrateUpTo(client, db, addProductPlaceTag)

    const createdStore = await client.execute('INSERT INTO store (name) VALUES (\'Rewe Süd\') RETURNING id')
    const storeId = Number(createdStore.rows[0]!.id)
    const createdShelf = await client.execute(`INSERT INTO shelf (store_id, name, x, y, width, height) VALUES (${storeId}, 'Regal 1', 0, 0, 2, 2) RETURNING id`)
    const shelfId = Number(createdShelf.rows[0]!.id)
    const otherShelf = await client.execute(`INSERT INTO shelf (store_id, name, x, y, width, height) VALUES (${storeId}, 'Regal 2', 3, 0, 2, 2) RETURNING id`)
    const otherShelfId = Number(otherShelf.rows[0]!.id)

    const createdCategory = await client.execute('INSERT INTO category (name) VALUES (\'Milchprodukte\') RETURNING id')
    const categoryId = Number(createdCategory.rows[0]!.id)

    const milk = await client.execute('INSERT INTO product (name, category_id) VALUES (\'Milch\', ' + categoryId + ') RETURNING id')
    const milkId = Number(milk.rows[0]!.id)
    const butter = await client.execute('INSERT INTO product (name, category_id) VALUES (\'Butter\', ' + categoryId + ') RETURNING id')
    const butterId = Number(butter.rows[0]!.id)
    const unrelatedProduct = await client.execute('INSERT INTO product (name) VALUES (\'Brot\') RETURNING id')
    const unrelatedProductId = Number(unrelatedProduct.rows[0]!.id)

    await client.execute(`INSERT INTO placement (store_id, category_id, shelf_id, side, part) VALUES (${storeId}, ${categoryId}, ${shelfId}, 'top', 1)`)
    await client.execute(`INSERT INTO override (store_id, product_id, shelf_id, side, part) VALUES (${storeId}, ${butterId}, ${otherShelfId}, 'bottom', 1)`)
    await client.execute(`INSERT INTO product_unavailable (product_id, store_id) VALUES (${unrelatedProductId}, ${storeId})`)
    const [list] = await db.select().from(shoppingList)
    await client.execute(`INSERT INTO list_item (list_id, product_id, quantity) VALUES (${list!.id}, ${milkId}, 1)`)

    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const places = await db.select().from(productPlace).where(eq(productPlace.storeId, storeId))
    const milkPlace = places.find(place => place.productId === milkId)
    const butterPlace = places.find(place => place.productId === butterId)

    expect(milkPlace).toMatchObject({ shelfId, side: 'top', part: 1 })
    expect(butterPlace).toMatchObject({ shelfId: otherShelfId, side: 'bottom', part: 1 })
    expect(places).toHaveLength(2)

    const reloadedShelves = await db.select().from(shelf).where(eq(shelf.storeId, storeId))
    expect(reloadedShelves).toHaveLength(2)
    const reloadedStores = await db.select().from(store)
    expect(reloadedStores).toHaveLength(1)
    const reloadedProducts = await db.select().from(product)
    expect(reloadedProducts.map(row => row.name).sort()).toEqual(['Brot', 'Butter', 'Milch'])
    const reloadedUnavailable = await db.select().from(productUnavailable)
    expect(reloadedUnavailable).toHaveLength(1)
    const reloadedItems = await db.select().from(listItem)
    expect(reloadedItems).toHaveLength(1)
    expect(reloadedItems[0]!.productId).toBe(milkId)
  })

  it('leaves a product without a category placement and without an exception unplaced', async () => {
    const { client, db } = await openDatabase()
    await migrateUpTo(client, db, addProductPlaceTag)

    const createdStore = await client.execute('INSERT INTO store (name) VALUES (\'Edeka Mitte\') RETURNING id')
    const storeId = Number(createdStore.rows[0]!.id)
    const createdProduct = await client.execute('INSERT INTO product (name) VALUES (\'Mehl\') RETURNING id')
    const productId = Number(createdProduct.rows[0]!.id)

    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const places = await db.select().from(productPlace).where(eq(productPlace.storeId, storeId))
    expect(places.find(place => place.productId === productId)).toBeUndefined()
  })

  it('gives no place to a product marked „Gibt es hier nicht“ and keeps the mark, per store', async () => {
    const { client, db } = await openDatabase()
    await migrateUpTo(client, db, addProductPlaceTag)

    const southStore = await client.execute('INSERT INTO store (name) VALUES (\'Rewe Süd\') RETURNING id')
    const southStoreId = Number(southStore.rows[0]!.id)
    const centreStore = await client.execute('INSERT INTO store (name) VALUES (\'Edeka Mitte\') RETURNING id')
    const centreStoreId = Number(centreStore.rows[0]!.id)
    const southShelf = await client.execute(`INSERT INTO shelf (store_id, name, x, y, width, height) VALUES (${southStoreId}, 'Regal 1', 0, 0, 2, 2) RETURNING id`)
    const southShelfId = Number(southShelf.rows[0]!.id)
    const centreShelf = await client.execute(`INSERT INTO shelf (store_id, name, x, y, width, height) VALUES (${centreStoreId}, 'Regal 4', 0, 0, 2, 2) RETURNING id`)
    const centreShelfId = Number(centreShelf.rows[0]!.id)

    const createdCategory = await client.execute('INSERT INTO category (name) VALUES (\'Milchprodukte\') RETURNING id')
    const categoryId = Number(createdCategory.rows[0]!.id)
    const yoghurt = await client.execute(`INSERT INTO product (name, category_id) VALUES ('Joghurt', ${categoryId}) RETURNING id`)
    const yoghurtId = Number(yoghurt.rows[0]!.id)

    await client.execute(`INSERT INTO placement (store_id, category_id, shelf_id, side, part) VALUES (${southStoreId}, ${categoryId}, ${southShelfId}, 'top', 1)`)
    await client.execute(`INSERT INTO placement (store_id, category_id, shelf_id, side, part) VALUES (${centreStoreId}, ${categoryId}, ${centreShelfId}, 'left', 1)`)
    await client.execute(`INSERT INTO product_unavailable (product_id, store_id) VALUES (${yoghurtId}, ${southStoreId})`)

    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const places = await db.select().from(productPlace).where(eq(productPlace.productId, yoghurtId))
    expect(places.map(({ storeId, shelfId, side, part }) => ({ storeId, shelfId, side, part }))).toEqual([
      { storeId: centreStoreId, shelfId: centreShelfId, side: 'left', part: 1 },
    ])
    const marks = await db.select().from(productUnavailable)
    expect(marks.map(({ productId, storeId }) => ({ productId, storeId }))).toEqual([{ productId: yoghurtId, storeId: southStoreId }])
  })
})
