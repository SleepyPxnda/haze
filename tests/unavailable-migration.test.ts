import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listItem, product, productPlace, productUnavailable, store } from '../server/db/schema'

const unavailableMigrationTag = '0014_left_domino'

let directory: string
let databasePath: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-unavailable-'))
  databasePath = join(directory, 'test.db')
})

afterEach(() => {
  rmSync(directory, { recursive: true, force: true })
})

function migrationsBeforeUnavailable(): string {
  const folder = join(directory, 'migrations-before-unavailable')
  cpSync(resolve(process.cwd(), 'drizzle'), folder, { recursive: true })
  const journalPath = join(folder, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] }
  const cutoffIndex = journal.entries.findIndex(entry => entry.tag === unavailableMigrationTag)
  journal.entries = journal.entries.slice(0, cutoffIndex)
  writeFileSync(journalPath, JSON.stringify(journal))
  return folder
}

async function openDatabase() {
  const client = createClient({ url: `file:${databasePath}` })
  await client.execute('PRAGMA foreign_keys = ON')
  return drizzle(client)
}

describe('product_unavailable migration', () => {
  it('leaves existing products, stores, exceptions and list entries untouched', async () => {
    const client = createClient({ url: `file:${databasePath}` })
    await client.execute('PRAGMA foreign_keys = ON')
    const db = drizzle(client)
    await migrate(db, { migrationsFolder: migrationsBeforeUnavailable() })

    const createdProduct = await client.execute('INSERT INTO product (name) VALUES (\'Tortilla-Wraps\') RETURNING id')
    const productId = Number(createdProduct.rows[0]!.id)
    const createdStore = await client.execute('INSERT INTO store (name) VALUES (\'Edeka Mitte\') RETURNING id')
    const storeId = Number(createdStore.rows[0]!.id)
    const createdShelf = await client.execute(`INSERT INTO shelf (store_id, name, x, y, width, height) VALUES (${storeId}, 'Regal 1', 0, 0, 2, 2) RETURNING id`)
    const shelfId = Number(createdShelf.rows[0]!.id)
    await client.execute(`INSERT INTO override (store_id, product_id, shelf_id, side, part) VALUES (${storeId}, ${productId}, ${shelfId}, 'top', 1)`)
    const lists = await client.execute('SELECT id FROM shopping_list')
    await client.execute(`INSERT INTO list_item (list_id, product_id, quantity) VALUES (${lists.rows[0]!.id}, ${productId}, 2)`)

    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [reloadedProduct] = await db.select().from(product).where(eq(product.id, productId))
    const [reloadedStore] = await db.select().from(store).where(eq(store.id, storeId))
    expect(reloadedProduct!.name).toBe('Tortilla-Wraps')
    expect(reloadedStore!.name).toBe('Edeka Mitte')
    expect(await db.select().from(productPlace)).toHaveLength(1)
    const entries = await db.select().from(listItem)
    expect(entries).toHaveLength(1)
    expect(entries[0]!.quantity).toBe(2)
    expect(await db.select().from(productUnavailable)).toHaveLength(0)
  })

  it('deletes a mark when its product is deleted', async () => {
    const db = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [createdProduct] = await db.insert(product).values({ name: 'Spaghetti' }).returning()
    const [createdStore] = await db.insert(store).values({ name: 'Rewe Süd' }).returning()
    await db.insert(productUnavailable).values({ productId: createdProduct.id, storeId: createdStore.id })

    await db.delete(product).where(eq(product.id, createdProduct.id))

    const rows = await db.select().from(productUnavailable)
    expect(rows).toHaveLength(0)
  })

  it('deletes a mark when its store is deleted', async () => {
    const db = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [createdProduct] = await db.insert(product).values({ name: 'Spaghetti' }).returning()
    const [createdStore] = await db.insert(store).values({ name: 'Rewe Süd' }).returning()
    await db.insert(productUnavailable).values({ productId: createdProduct.id, storeId: createdStore.id })

    await db.delete(store).where(eq(store.id, createdStore.id))

    const rows = await db.select().from(productUnavailable)
    expect(rows).toHaveLength(0)
  })

  it('rejects a second mark for the same product and store', async () => {
    const db = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [createdProduct] = await db.insert(product).values({ name: 'Spaghetti' }).returning()
    const [createdStore] = await db.insert(store).values({ name: 'Rewe Süd' }).returning()
    await db.insert(productUnavailable).values({ productId: createdProduct.id, storeId: createdStore.id })

    await expect(db.insert(productUnavailable).values({ productId: createdProduct.id, storeId: createdStore.id })).rejects.toThrow()
  })
})
