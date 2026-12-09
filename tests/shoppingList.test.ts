import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listItem, shoppingList } from '../server/db/schema'

const migrationsFolder = resolve(process.cwd(), 'drizzle')
const firstListMigrationIndex = 9

let directory: string
let databasePath: string
let previousDatabaseUrl: string | undefined
let closeServerClient: (() => void) | null = null

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-shopping-list-'))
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

function migrationsBeforeLists(): string {
  const folder = join(directory, 'migrations-before-lists')
  cpSync(migrationsFolder, folder, { recursive: true })
  const journalPath = join(folder, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { idx: number }[] }
  journal.entries = journal.entries.filter(entry => entry.idx < firstListMigrationIndex)
  writeFileSync(journalPath, JSON.stringify(journal))
  return folder
}

async function loadServer() {
  process.env.DATABASE_URL = `file:${databasePath}`
  vi.resetModules()
  vi.stubGlobal('createError', (input: { statusCode: number, statusMessage: string }) => Object.assign(new Error(input.statusMessage), input))
  const { client, db } = await import('../server/db')
  closeServerClient = () => client.close()
  await client.execute('PRAGMA foreign_keys = ON')
  await migrate(db, { migrationsFolder })
  const schema = await import('../server/db/schema')
  const listItemUtils = await import('../server/utils/listItem')
  const shoppingListUtils = await import('../server/utils/shoppingList')
  return { db, schema, ...listItemUtils, ...shoppingListUtils }
}

describe('shopping list migration', () => {
  it('moves existing entries to one list "Einkaufsliste"', async () => {
    const client = createClient({ url: `file:${databasePath}` })
    await client.execute('PRAGMA foreign_keys = ON')
    const db = drizzle(client)
    await migrate(db, { migrationsFolder: migrationsBeforeLists() })

    const milk = await client.execute('INSERT INTO product (name) VALUES (\'Milch\') RETURNING id')
    const butter = await client.execute('INSERT INTO product (name) VALUES (\'Butter\') RETURNING id')
    await client.execute(`INSERT INTO list_item (product_id, quantity) VALUES (${milk.rows[0]!.id}, 2)`)
    await client.execute(`INSERT INTO list_item (product_id, quantity) VALUES (${butter.rows[0]!.id}, 1)`)

    await migrate(db, { migrationsFolder })

    const lists = await db.select().from(shoppingList)
    expect(lists).toHaveLength(1)
    expect(lists[0]!.name).toBe('Einkaufsliste')

    const items = await db.select().from(listItem)
    expect(items).toHaveLength(2)
    expect(items.every(item => item.listId === lists[0]!.id)).toBe(true)

    client.close()
  })
})

describe('addToList', () => {
  it('adds up quantities within a list and keeps a separate entry on another list', async () => {
    const server = await loadServer()
    const [einkaufsliste] = await server.db.select().from(server.schema.shoppingList)
    const [drogerie] = await server.db.insert(server.schema.shoppingList).values({ name: 'Drogerie' }).returning()
    const [toothpaste] = await server.db.insert(server.schema.product).values({ name: 'Zahnpasta' }).returning()

    const firstId = await server.addToList(einkaufsliste!.id, toothpaste!.id, { quantity: 1, unit: null })
    const mergedId = await server.addToList(einkaufsliste!.id, toothpaste!.id, { quantity: 2, unit: null })
    const otherListId = await server.addToList(drogerie!.id, toothpaste!.id, { quantity: 1, unit: null })

    expect(mergedId).toBe(firstId)
    expect(otherListId).not.toBe(firstId)

    const rows = await server.db.select().from(server.schema.listItem).where(eq(server.schema.listItem.productId, toothpaste!.id))
    expect(rows).toHaveLength(2)
    expect(rows.find(row => row.listId === einkaufsliste!.id)!.quantity).toBe(3)
    expect(rows.find(row => row.listId === drogerie!.id)!.quantity).toBe(1)
  })
})

describe('deleteListWithItems', () => {
  it('refuses to delete the last list', async () => {
    const server = await loadServer()
    const [einkaufsliste] = await server.db.select().from(server.schema.shoppingList)

    await expect(server.deleteListWithItems(einkaufsliste!.id)).rejects.toMatchObject({ statusCode: 409, statusMessage: 'Eine Liste bleibt immer.' })
    expect(await server.db.select().from(server.schema.shoppingList)).toHaveLength(1)
  })

  it('removes only the deleted list and its entries', async () => {
    const server = await loadServer()
    const [einkaufsliste] = await server.db.select().from(server.schema.shoppingList)
    const [drogerie] = await server.db.insert(server.schema.shoppingList).values({ name: 'Drogerie' }).returning()
    const [milk] = await server.db.insert(server.schema.product).values({ name: 'Milch' }).returning()
    const [toothpaste] = await server.db.insert(server.schema.product).values({ name: 'Zahnpasta' }).returning()
    await server.addToList(einkaufsliste!.id, milk!.id, { quantity: 1, unit: null })
    await server.addToList(drogerie!.id, toothpaste!.id, { quantity: 1, unit: null })
    await server.addToList(drogerie!.id, milk!.id, { quantity: 1, unit: null })

    await server.deleteListWithItems(drogerie!.id)

    const remainingLists = await server.db.select().from(server.schema.shoppingList)
    expect(remainingLists.map(list => list.id)).toEqual([einkaufsliste!.id])
    const remainingItems = await server.db.select().from(server.schema.listItem)
    expect(remainingItems.map(item => [item.listId, item.productId])).toEqual([[einkaufsliste!.id, milk!.id]])
  })

  it('answers 404 for an unknown list', async () => {
    const server = await loadServer()
    await expect(server.deleteListWithItems(999)).rejects.toMatchObject({ statusCode: 404 })
  })
})

describe('shopping list names', () => {
  it('trims and enforces 1 to 40 characters', async () => {
    const { shoppingListCreateSchema, shoppingListUpdateSchema } = await loadServer()
    expect(shoppingListCreateSchema.parse({ name: '  Drogerie  ' }).name).toBe('Drogerie')
    expect(() => shoppingListCreateSchema.parse({ name: '   ' })).toThrow()
    expect(() => shoppingListCreateSchema.parse({ name: 'x'.repeat(41) })).toThrow()
    expect(shoppingListCreateSchema.parse({ name: 'x'.repeat(40) }).name).toHaveLength(40)
    expect(() => shoppingListUpdateSchema.parse({ name: '' })).toThrow()
  })

  it('checks uniqueness case- and accent-aware, ignoring the renamed list itself', async () => {
    const server = await loadServer()
    const [einkaufsliste] = await server.db.select().from(server.schema.shoppingList)
    await server.db.insert(server.schema.shoppingList).values({ name: 'Äpfel' })

    expect(await server.nameTaken('einkaufsliste')).toBe(true)
    expect(await server.nameTaken('EINKAUFSLISTE')).toBe(true)
    expect(await server.nameTaken('äpfel')).toBe(true)
    expect(await server.nameTaken('Apfel')).toBe(false)
    expect(await server.nameTaken('Drogerie')).toBe(false)
    expect(await server.nameTaken('Einkaufsliste', einkaufsliste!.id)).toBe(false)
    expect(await server.nameTaken('ÄPFEL', einkaufsliste!.id)).toBe(true)
  })
})

describe('restoreListItem', () => {
  it('puts a deleted entry back with its quantity, unit, state and position', async () => {
    const server = await loadServer()
    const [einkaufsliste] = await server.db.select().from(server.schema.shoppingList)
    const [milk] = await server.db.insert(server.schema.product).values({ name: 'Milch' }).returning()
    const [flour] = await server.db.insert(server.schema.product).values({ name: 'Mehl' }).returning()
    const [butter] = await server.db.insert(server.schema.product).values({ name: 'Butter' }).returning()
    const rows = await server.db.insert(server.schema.listItem).values([
      { listId: einkaufsliste!.id, productId: milk!.id, quantity: 1, createdAt: '2026-12-01T08:00:00.000Z' },
      { listId: einkaufsliste!.id, productId: flour!.id, quantity: 500, unit: 'g', checked: true, checkedAt: '2026-12-02T09:00:00.000Z', skippedOn: '2026-12-02', createdAt: '2026-12-01T09:00:00.000Z' },
      { listId: einkaufsliste!.id, productId: butter!.id, quantity: 1, createdAt: '2026-12-01T10:00:00.000Z' },
    ]).returning()
    const deleted = rows[1]!
    await server.db.delete(server.schema.listItem).where(eq(server.schema.listItem.id, deleted.id))

    const restoredId = await server.restoreListItem({
      listId: deleted.listId,
      productId: deleted.productId,
      quantity: deleted.quantity,
      unit: deleted.unit,
      checked: deleted.checked,
      checkedAt: deleted.checkedAt,
      skippedOn: deleted.skippedOn,
      createdAt: deleted.createdAt,
    })

    const [restored] = await server.db.select().from(server.schema.listItem).where(eq(server.schema.listItem.id, restoredId))
    expect(restored).toMatchObject({ productId: flour!.id, quantity: 500, unit: 'g', checked: true, checkedAt: '2026-12-02T09:00:00.000Z', skippedOn: '2026-12-02', createdAt: '2026-12-01T09:00:00.000Z' })
    const ordered = await server.db.select().from(server.schema.listItem).orderBy(server.schema.listItem.createdAt)
    expect(ordered.map(row => row.productId)).toEqual([milk!.id, flour!.id, butter!.id])
  })

  it('refuses when the product is already back on the list', async () => {
    const server = await loadServer()
    const [einkaufsliste] = await server.db.select().from(server.schema.shoppingList)
    const [milk] = await server.db.insert(server.schema.product).values({ name: 'Milch' }).returning()
    await server.addToList(einkaufsliste!.id, milk!.id, { quantity: 1, unit: null })

    await expect(server.restoreListItem({
      listId: einkaufsliste!.id,
      productId: milk!.id,
      quantity: 2,
      unit: null,
      checked: false,
      checkedAt: null,
      skippedOn: null,
      createdAt: '2026-12-01T08:00:00.000Z',
    })).rejects.toMatchObject({ statusCode: 409 })
  })
})
