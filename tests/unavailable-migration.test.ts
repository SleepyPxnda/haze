import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { product, productUnavailable, store } from '../server/db/schema'

let directory: string
let databasePath: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-unavailable-'))
  databasePath = join(directory, 'test.db')
})

afterEach(() => {
  rmSync(directory, { recursive: true, force: true })
})

async function openDatabase() {
  const client = createClient({ url: `file:${databasePath}` })
  await client.execute('PRAGMA foreign_keys = ON')
  return drizzle(client)
}

describe('product_unavailable migration', () => {
  it('leaves existing products and stores untouched', async () => {
    const db = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [createdProduct] = await db.insert(product).values({ name: 'Tortilla-Wraps' }).returning()
    const [createdStore] = await db.insert(store).values({ name: 'Edeka Mitte' }).returning()

    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [reloadedProduct] = await db.select().from(product).where(eq(product.id, createdProduct.id))
    const [reloadedStore] = await db.select().from(store).where(eq(store.id, createdStore.id))
    expect(reloadedProduct.name).toBe('Tortilla-Wraps')
    expect(reloadedStore.name).toBe('Edeka Mitte')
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
