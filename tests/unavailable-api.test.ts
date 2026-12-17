import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { eq } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const migrationsFolder = resolve(process.cwd(), 'drizzle')

let directory: string
let databasePath: string
let previousDatabaseUrl: string | undefined
let closeServerClient: (() => void) | null = null

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-unavailable-api-'))
  databasePath = join(directory, 'test.db')
  previousDatabaseUrl = process.env.DATABASE_URL
})

afterEach(() => {
  closeServerClient?.()
  closeServerClient = null
  process.env.DATABASE_URL = previousDatabaseUrl
  vi.unstubAllGlobals()
  rmSync(directory, { recursive: true, force: true })
})

async function loadServer() {
  process.env.DATABASE_URL = `file:${databasePath}`
  vi.resetModules()
  const { client, db } = await import('../server/db')
  closeServerClient = () => client.close()
  await client.execute('PRAGMA foreign_keys = ON')
  await migrate(db, { migrationsFolder })
  const schema = await import('../server/db/schema')
  const productUnavailableUtils = await import('../server/utils/productUnavailable')
  return { db, schema, ...productUnavailableUtils }
}

describe('replaceUnavailableStores', () => {
  it('replaces the full set of marked stores', async () => {
    const server = await loadServer()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Tortilla-Wraps' }).returning()
    const [storeA] = await server.db.insert(server.schema.store).values({ name: 'Edeka Mitte' }).returning()
    const [storeB] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()

    await server.replaceUnavailableStores(product!.id, [storeA!.id, storeB!.id])
    let rows = await server.db.select().from(server.schema.productUnavailable).where(eq(server.schema.productUnavailable.productId, product!.id))
    expect(rows.map(row => row.storeId).sort()).toEqual([storeA!.id, storeB!.id].sort())

    await server.replaceUnavailableStores(product!.id, [storeA!.id])
    rows = await server.db.select().from(server.schema.productUnavailable).where(eq(server.schema.productUnavailable.productId, product!.id))
    expect(rows.map(row => row.storeId)).toEqual([storeA!.id])

    await server.replaceUnavailableStores(product!.id, [storeB!.id, storeB!.id])
    rows = await server.db.select().from(server.schema.productUnavailable).where(eq(server.schema.productUnavailable.productId, product!.id))
    expect(rows.map(row => row.storeId)).toEqual([storeB!.id])

    await server.replaceUnavailableStores(product!.id, [])
    rows = await server.db.select().from(server.schema.productUnavailable).where(eq(server.schema.productUnavailable.productId, product!.id))
    expect(rows).toHaveLength(0)
  })
})

describe('markUnavailableInStore', () => {
  it('removes an existing place in the same store, in one transaction', async () => {
    const server = await loadServer()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Spaghetti' }).returning()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()
    const [shelf] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 0, y: 0, width: 2, height: 2 }).returning()
    await server.db.insert(server.schema.productPlace).values({ storeId: targetStore!.id, productId: product!.id, shelfId: shelf!.id, side: 'top', part: 1 })

    await server.markUnavailableInStore(targetStore!.id, product!.id)

    const places = await server.db.select().from(server.schema.productPlace).where(eq(server.schema.productPlace.productId, product!.id))
    expect(places).toHaveLength(0)
    const marks = await server.db.select().from(server.schema.productUnavailable).where(eq(server.schema.productUnavailable.productId, product!.id))
    expect(marks).toHaveLength(1)
    expect(marks[0]!.storeId).toBe(targetStore!.id)
  })

  it('is idempotent when the product is already marked unavailable', async () => {
    const server = await loadServer()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Spaghetti' }).returning()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()

    await server.markUnavailableInStore(targetStore!.id, product!.id)
    await server.markUnavailableInStore(targetStore!.id, product!.id)

    const marks = await server.db.select().from(server.schema.productUnavailable).where(eq(server.schema.productUnavailable.productId, product!.id))
    expect(marks).toHaveLength(1)
  })
})

describe('unmarkUnavailableInStore', () => {
  it('removes the mark and returns the deleted row', async () => {
    const server = await loadServer()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Spaghetti' }).returning()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()
    await server.markUnavailableInStore(targetStore!.id, product!.id)

    const deleted = await server.unmarkUnavailableInStore(targetStore!.id, product!.id)
    expect(deleted?.productId).toBe(product!.id)

    const marks = await server.db.select().from(server.schema.productUnavailable)
    expect(marks).toHaveLength(0)
  })

  it('returns undefined when there is no mark to remove', async () => {
    const server = await loadServer()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Spaghetti' }).returning()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()

    expect(await server.unmarkUnavailableInStore(targetStore!.id, product!.id)).toBeUndefined()
  })
})

describe('product_unavailable cascades', () => {
  it('removes marks when the product is deleted', async () => {
    const server = await loadServer()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Spaghetti' }).returning()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()
    await server.markUnavailableInStore(targetStore!.id, product!.id)

    await server.db.delete(server.schema.product).where(eq(server.schema.product.id, product!.id))

    expect(await server.db.select().from(server.schema.productUnavailable)).toHaveLength(0)
  })

  it('removes marks when the store is deleted', async () => {
    const server = await loadServer()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Spaghetti' }).returning()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()
    await server.markUnavailableInStore(targetStore!.id, product!.id)

    await server.db.delete(server.schema.store).where(eq(server.schema.store.id, targetStore!.id))

    expect(await server.db.select().from(server.schema.productUnavailable)).toHaveLength(0)
  })
})
