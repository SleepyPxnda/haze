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
  directory = mkdtempSync(join(tmpdir(), 'haze-plan-snapshot-api-'))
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
  vi.stubGlobal('createError', (input: { statusCode: number, statusMessage: string }) => Object.assign(new Error(input.statusMessage), input))
  vi.resetModules()
  const { client, db } = await import('../server/db')
  closeServerClient = () => client.close()
  await client.execute('PRAGMA foreign_keys = ON')
  await migrate(db, { migrationsFolder })
  const schema = await import('../server/db/schema')
  const planSnapshotUtils = await import('../server/utils/planSnapshot')
  return { db, schema, ...planSnapshotUtils }
}

describe('plan snapshot round trip', () => {
  it('keeps every id when restoring a snapshot', async () => {
    const server = await loadServer()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 10, rows: 10, entranceX: 0, entranceY: 0, checkoutX: 9, checkoutY: 9 }).returning()
    const [category] = await server.db.insert(server.schema.category).values({ name: 'Obst' }).returning()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Banane' }).returning()
    const [shelf] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()
    const [side] = await server.db.insert(server.schema.shelfSide).values({ shelfId: shelf!.id, side: 'top', parts: 2 }).returning()
    const [wall] = await server.db.insert(server.schema.wall).values({ storeId: targetStore!.id, x: 8, y: 8, width: 1, height: 1 }).returning()
    const [placement] = await server.db.insert(server.schema.placement).values({ storeId: targetStore!.id, categoryId: category!.id, shelfId: shelf!.id, side: 'top', part: 1 }).returning()
    const [override] = await server.db.insert(server.schema.override).values({ storeId: targetStore!.id, productId: product!.id, shelfId: shelf!.id, side: 'top', part: 2 }).returning()

    const snapshot = await server.getPlanSnapshot(targetStore!.id)
    expect(snapshot?.shelves).toEqual([{ id: shelf!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }])
    expect(snapshot?.shelfSides).toEqual([{ id: side!.id, shelfId: shelf!.id, side: 'top', parts: 2 }])
    expect(snapshot?.walls).toEqual([{ id: wall!.id, x: 8, y: 8, width: 1, height: 1 }])
    expect(snapshot?.placements).toEqual([{ id: placement!.id, categoryId: category!.id, shelfId: shelf!.id, side: 'top', part: 1 }])
    expect(snapshot?.overrides).toEqual([{ id: override!.id, productId: product!.id, shelfId: shelf!.id, side: 'top', part: 2 }])

    await server.db.delete(server.schema.shelf).where(eq(server.schema.shelf.id, shelf!.id))
    expect(await server.db.select().from(server.schema.shelf)).toHaveLength(0)

    await server.applyPlanSnapshot(targetStore!.id, snapshot!)

    const restoredShelves = await server.db.select().from(server.schema.shelf)
    expect(restoredShelves.map(({ createdAt: _createdAt, ...row }) => row)).toEqual([{ id: shelf!.id, storeId: targetStore!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }])
    const restoredSides = await server.db.select().from(server.schema.shelfSide)
    expect(restoredSides).toEqual([side])
    const restoredPlacements = await server.db.select().from(server.schema.placement)
    expect(restoredPlacements.map(({ createdAt: _createdAt, ...row }) => row)).toEqual([{ id: placement!.id, storeId: targetStore!.id, categoryId: category!.id, shelfId: shelf!.id, side: 'top', part: 1 }])
    const restoredOverrides = await server.db.select().from(server.schema.override)
    expect(restoredOverrides.map(({ createdAt: _createdAt, ...row }) => row)).toEqual([{ id: override!.id, storeId: targetStore!.id, productId: product!.id, shelfId: shelf!.id, side: 'top', part: 2 }])
  })

  it('restores everything a shelf delete removed, with the same ids', async () => {
    const server = await loadServer()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 10, rows: 10 }).returning()
    const [category] = await server.db.insert(server.schema.category).values({ name: 'Obst' }).returning()
    const [shelf] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()
    await server.db.insert(server.schema.placement).values({ storeId: targetStore!.id, categoryId: category!.id, shelfId: shelf!.id, side: 'top', part: 1 })

    const snapshot = await server.getPlanSnapshot(targetStore!.id)
    await server.db.delete(server.schema.shelf).where(eq(server.schema.shelf.id, shelf!.id))
    expect(await server.db.select().from(server.schema.placement)).toHaveLength(0)

    await server.applyPlanSnapshot(targetStore!.id, snapshot!)

    expect(await server.db.select().from(server.schema.shelf)).toHaveLength(1)
    expect(await server.db.select().from(server.schema.placement)).toHaveLength(1)
  })

  it('rejects a foreign shelf id', async () => {
    const server = await loadServer()
    const [storeA] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 10, rows: 10 }).returning()
    const [storeB] = await server.db.insert(server.schema.store).values({ name: 'Edeka Mitte', columns: 10, rows: 10 }).returning()
    const [shelf] = await server.db.insert(server.schema.shelf).values({ storeId: storeB!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()

    const foreignSnapshot = {
      columns: 10,
      rows: 10,
      entrance: null,
      checkout: null,
      shelves: [],
      shelfSides: [],
      walls: [],
      placements: [{ id: 1, categoryId: 1, shelfId: shelf!.id, side: 'top' as const, part: 1 }],
      overrides: [],
    }

    await expect(server.applyPlanSnapshot(storeA!.id, foreignSnapshot)).rejects.toMatchObject({ statusCode: 400 })
  })

  it('rejects shelf and wall ids that belong to another store', async () => {
    const server = await loadServer()
    const [storeA] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 10, rows: 10 }).returning()
    const [storeB] = await server.db.insert(server.schema.store).values({ name: 'Edeka Mitte', columns: 10, rows: 10 }).returning()
    const [foreignShelf] = await server.db.insert(server.schema.shelf).values({ storeId: storeB!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()
    const [foreignWall] = await server.db.insert(server.schema.wall).values({ storeId: storeB!.id, x: 8, y: 8, width: 1, height: 1 }).returning()
    const empty = { columns: 10, rows: 10, entrance: null, checkout: null, shelves: [], shelfSides: [], walls: [], placements: [], overrides: [] }

    await expect(server.applyPlanSnapshot(storeA!.id, { ...empty, shelves: [{ id: foreignShelf!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }] }))
      .rejects.toMatchObject({ statusCode: 400 })
    await expect(server.applyPlanSnapshot(storeA!.id, { ...empty, walls: [{ id: foreignWall!.id, x: 8, y: 8, width: 1, height: 1 }] }))
      .rejects.toMatchObject({ statusCode: 400 })
    expect(await server.db.select().from(server.schema.shelf).where(eq(server.schema.shelf.storeId, storeB!.id))).toHaveLength(1)
  })

  it('does not restore an exception for a product marked as not sold in the store since', async () => {
    const server = await loadServer()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 10, rows: 10 }).returning()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Banane' }).returning()
    const [shelf] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()
    await server.db.insert(server.schema.override).values({ storeId: targetStore!.id, productId: product!.id, shelfId: shelf!.id, side: 'top', part: 1 })

    const snapshot = await server.getPlanSnapshot(targetStore!.id)
    await server.db.delete(server.schema.override)
    await server.db.insert(server.schema.productUnavailable).values({ productId: product!.id, storeId: targetStore!.id })

    await server.applyPlanSnapshot(targetStore!.id, snapshot!)

    expect(await server.db.select().from(server.schema.override)).toHaveLength(0)
    expect(await server.db.select().from(server.schema.productUnavailable)).toHaveLength(1)
  })

  it('leaves product_unavailable marks of the store untouched', async () => {
    const server = await loadServer()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 10, rows: 10 }).returning()
    const [product] = await server.db.insert(server.schema.product).values({ name: 'Banane' }).returning()
    await server.db.insert(server.schema.productUnavailable).values({ productId: product!.id, storeId: targetStore!.id })

    const snapshot = await server.getPlanSnapshot(targetStore!.id)
    await server.applyPlanSnapshot(targetStore!.id, snapshot!)

    const marks = await server.db.select().from(server.schema.productUnavailable)
    expect(marks).toHaveLength(1)
    expect(marks[0]!.storeId).toBe(targetStore!.id)
  })

  it('moves several shelves and a wall together in one snapshot write', async () => {
    const server = await loadServer()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 20, rows: 20 }).returning()
    const [shelfA] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()
    const [shelfB] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 2', x: 6, y: 2, width: 1, height: 1 }).returning()
    const [movedWall] = await server.db.insert(server.schema.wall).values({ storeId: targetStore!.id, x: 2, y: 5, width: 1, height: 1 }).returning()

    const snapshot = await server.getPlanSnapshot(targetStore!.id)
    const moved = {
      ...snapshot!,
      shelves: snapshot!.shelves.map(row => ({ ...row, x: row.x + 1, y: row.y + 1 })),
      walls: snapshot!.walls.map(row => ({ ...row, x: row.x + 1, y: row.y + 1 })),
    }

    await server.applyPlanSnapshot(targetStore!.id, moved)

    const shelves = await server.db.select().from(server.schema.shelf)
    expect(shelves.find(row => row.id === shelfA!.id)).toMatchObject({ x: 3, y: 3 })
    expect(shelves.find(row => row.id === shelfB!.id)).toMatchObject({ x: 7, y: 3 })
    const walls = await server.db.select().from(server.schema.wall)
    expect(walls.find(row => row.id === movedWall!.id)).toMatchObject({ x: 3, y: 6 })
  })

  it('adds a copied shelf alongside the original in one snapshot write', async () => {
    const server = await loadServer()
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 20, rows: 20 }).returning()
    const [category] = await server.db.insert(server.schema.category).values({ name: 'Obst' }).returning()
    const [originalShelf] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()
    const [side] = await server.db.insert(server.schema.shelfSide).values({ shelfId: originalShelf!.id, side: 'top', parts: 2 }).returning()
    await server.db.insert(server.schema.placement).values({ storeId: targetStore!.id, categoryId: category!.id, shelfId: originalShelf!.id, side: 'top', part: 1 })

    const snapshot = await server.getPlanSnapshot(targetStore!.id)
    const copyId = originalShelf!.id + 1000
    const withCopy = {
      ...snapshot!,
      shelves: [...snapshot!.shelves, { id: copyId, name: 'Regal 2', x: 2, y: 5, width: 2, height: 1 }],
      shelfSides: [...snapshot!.shelfSides, { id: side!.id + 1000, shelfId: copyId, side: 'top' as const, parts: 2 }],
    }

    await server.applyPlanSnapshot(targetStore!.id, withCopy)

    const shelves = await server.db.select().from(server.schema.shelf)
    expect(shelves).toHaveLength(2)
    expect(shelves.find(row => row.id === originalShelf!.id)).toMatchObject({ x: 2, y: 2 })
    expect(shelves.find(row => row.id === copyId)).toMatchObject({ x: 2, y: 5, name: 'Regal 2' })
    const placements = await server.db.select().from(server.schema.placement)
    expect(placements).toHaveLength(1)
    expect(placements[0]).toMatchObject({ shelfId: originalShelf!.id })
  })

  it('creates copies with temporary negative ids and keeps their side parts', async () => {
    const server = await loadServer()
    const [otherStore] = await server.db.insert(server.schema.store).values({ name: 'Edeka', columns: 20, rows: 20 }).returning()
    await server.db.insert(server.schema.shelf).values({ storeId: otherStore!.id, name: 'Regal 1', x: 1, y: 1, width: 1, height: 1 })
    const [targetStore] = await server.db.insert(server.schema.store).values({ name: 'Rewe Süd', columns: 20, rows: 20 }).returning()
    const [originalShelf] = await server.db.insert(server.schema.shelf).values({ storeId: targetStore!.id, name: 'Regal 1', x: 2, y: 2, width: 2, height: 1 }).returning()
    await server.db.insert(server.schema.shelfSide).values({ shelfId: originalShelf!.id, side: 'top', parts: 2 })

    const snapshot = await server.getPlanSnapshot(targetStore!.id)
    await server.applyPlanSnapshot(targetStore!.id, {
      ...snapshot!,
      shelves: [...snapshot!.shelves, { id: -1, name: 'Regal 2', x: 2, y: 5, width: 2, height: 1 }],
      shelfSides: [...snapshot!.shelfSides, { id: -2, shelfId: -1, side: 'top' as const, parts: 2 }],
      walls: [{ id: -3, x: 8, y: 8, width: 3, height: 1 }],
    })

    const shelves = await server.db.select().from(server.schema.shelf).where(eq(server.schema.shelf.storeId, targetStore!.id))
    expect(shelves).toHaveLength(2)
    const copy = shelves.find(row => row.name === 'Regal 2')!
    expect(copy.id).toBeGreaterThan(0)
    expect(copy).toMatchObject({ x: 2, y: 5, width: 2, height: 1 })
    const sides = await server.db.select().from(server.schema.shelfSide).where(eq(server.schema.shelfSide.shelfId, copy.id))
    expect(sides).toMatchObject([{ side: 'top', parts: 2 }])
    const walls = await server.db.select().from(server.schema.wall).where(eq(server.schema.wall.storeId, targetStore!.id))
    expect(walls).toMatchObject([{ x: 8, y: 8, width: 3, height: 1 }])
  })
})
