import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const migrationsFolder = resolve(process.cwd(), 'drizzle')

let directory: string
let databasePath: string
let previousDatabaseUrl: string | undefined
let closeServerClient: (() => void) | null = null

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-product-place-api-'))
  databasePath = join(directory, 'test.db')
  previousDatabaseUrl = process.env.DATABASE_URL
})

afterEach(() => {
  closeServerClient?.()
  closeServerClient = null
  process.env.DATABASE_URL = previousDatabaseUrl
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
  const productPlaceUtils = await import('../server/utils/productPlace')
  const productUnavailableUtils = await import('../server/utils/productUnavailable')
  return { db, schema, ...productPlaceUtils, ...productUnavailableUtils }
}

async function seed(server: Awaited<ReturnType<typeof loadServer>>) {
  const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd' }).returning()
  const [otherStore] = await server.db.insert(server.schema.store).values({ name: 'Edeka Mitte' }).returning()
  const [shelf] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 0, y: 0, width: 4, height: 2 }).returning()
  const [product] = await server.db.insert(server.schema.product).values({ name: 'Spaghetti' }).returning()
  return { storeId: targetStore!.id, otherStoreId: otherStore!.id, shelfId: shelf!.id, productId: product!.id }
}

function locations(rows: { storeId: number, productId: number, shelfId: number, side: string, part: number }[]) {
  return rows.map(({ storeId, productId, shelfId, side, part }) => ({ storeId, productId, shelfId, side, part }))
}

describe('saveProductPlace', () => {
  it('sets a place and moves it instead of adding a second one', async () => {
    const server = await loadServer()
    const { storeId, shelfId, productId } = await seed(server)

    await server.saveProductPlace(storeId, { productId, shelfId, side: 'top', part: 1 })
    await server.saveProductPlace(storeId, { productId, shelfId, side: 'bottom', part: 1 })

    expect(locations(await server.db.select().from(server.schema.productPlace))).toEqual([
      { storeId, productId, shelfId, side: 'bottom', part: 1 },
    ])
  })

  it('removes the „Gibt es hier nicht“ mark in this store only', async () => {
    const server = await loadServer()
    const { storeId, otherStoreId, shelfId, productId } = await seed(server)
    await server.markUnavailableInStore(storeId, productId)
    await server.markUnavailableInStore(otherStoreId, productId)

    await server.saveProductPlace(storeId, { productId, shelfId, side: 'top', part: 1 })

    const marks = await server.db.select().from(server.schema.productUnavailable)
    expect(marks.map(row => row.storeId)).toEqual([otherStoreId])
    expect(await server.db.select().from(server.schema.productPlace)).toHaveLength(1)
  })
})

describe('removeProductPlace', () => {
  it('removes the place and reports nothing to remove the second time', async () => {
    const server = await loadServer()
    const { storeId, shelfId, productId } = await seed(server)
    await server.saveProductPlace(storeId, { productId, shelfId, side: 'top', part: 1 })

    expect(await server.removeProductPlace(storeId, productId)).toMatchObject({ productId, shelfId })
    expect(await server.db.select().from(server.schema.productPlace)).toHaveLength(0)
    expect(await server.removeProductPlace(storeId, productId)).toBeUndefined()
  })
})

describe('marking „Gibt es hier nicht“', () => {
  it('removes the place in that store', async () => {
    const server = await loadServer()
    const { storeId, shelfId, productId } = await seed(server)
    await server.saveProductPlace(storeId, { productId, shelfId, side: 'top', part: 1 })

    await server.markUnavailableInStore(storeId, productId)

    expect(await server.db.select().from(server.schema.productPlace)).toHaveLength(0)
  })
})
