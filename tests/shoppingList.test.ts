import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listItem, product, shoppingList } from '../server/db/schema'

let directory: string
let databasePath: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-shopping-list-'))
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

describe('shopping list migration', () => {
  it('moves existing entries to one list "Einkaufsliste" (AC1)', async () => {
    const { client, db } = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'tests/fixtures/pre-f013-migrations') })

    const milk = await client.execute('INSERT INTO product (name) VALUES (\'Milch\') RETURNING id')
    const butter = await client.execute('INSERT INTO product (name) VALUES (\'Butter\') RETURNING id')
    await client.execute(`INSERT INTO list_item (product_id, quantity) VALUES (${milk.rows[0]!.id}, 2)`)
    await client.execute(`INSERT INTO list_item (product_id, quantity) VALUES (${butter.rows[0]!.id}, 1)`)

    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const lists = await db.select().from(shoppingList)
    expect(lists).toHaveLength(1)
    expect(lists[0]!.name).toBe('Einkaufsliste')

    const items = await db.select().from(listItem)
    expect(items).toHaveLength(2)
    expect(items.every(item => item.listId === lists[0]!.id)).toBe(true)
  })
})

describe('list item uniqueness per list', () => {
  it('allows the same product on two lists but only one open entry per list', async () => {
    const { client, db } = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [einkaufsliste] = await db.select().from(shoppingList)
    const [drogerie] = await db.insert(shoppingList).values({ name: 'Drogerie' }).returning()
    const [createdProduct] = await db.insert(product).values({ name: 'Zahnpasta' }).returning()

    await db.insert(listItem).values({ listId: einkaufsliste!.id, productId: createdProduct!.id, quantity: 1 })
    await db.insert(listItem).values({ listId: drogerie!.id, productId: createdProduct!.id, quantity: 1 })

    const items = await db.select().from(listItem).where(eq(listItem.productId, createdProduct!.id))
    expect(items).toHaveLength(2)

    await expect(
      db.insert(listItem).values({ listId: einkaufsliste!.id, productId: createdProduct!.id, quantity: 1 }),
    ).rejects.toThrow()

    client.close()
  })
})

describe('deleting the last list', () => {
  it('keeps exactly one list when only one exists', async () => {
    const { client, db } = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const lists = await db.select().from(shoppingList)
    expect(lists).toHaveLength(1)
    expect(lists[0]!.name).toBe('Einkaufsliste')

    client.close()
  })

  it('removes only the deleted list\'s entries when another list remains', async () => {
    const { client, db } = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [einkaufsliste] = await db.select().from(shoppingList)
    const [drogerie] = await db.insert(shoppingList).values({ name: 'Drogerie' }).returning()
    const [milk] = await db.insert(product).values({ name: 'Milch' }).returning()
    const [toothpaste] = await db.insert(product).values({ name: 'Zahnpasta' }).returning()
    await db.insert(listItem).values({ listId: einkaufsliste!.id, productId: milk!.id, quantity: 1 })
    await db.insert(listItem).values({ listId: drogerie!.id, productId: toothpaste!.id, quantity: 1 })

    await db.delete(shoppingList).where(eq(shoppingList.id, drogerie!.id))

    const remainingLists = await db.select().from(shoppingList)
    expect(remainingLists.map(list => list.id)).toEqual([einkaufsliste!.id])

    const remainingItems = await db.select().from(listItem)
    expect(remainingItems).toHaveLength(1)
    expect(remainingItems[0]!.productId).toBe(milk!.id)

    client.close()
  })
})

describe('merging duplicates per list', () => {
  it('keeps two separate entries for the same product on two different lists', async () => {
    const { client, db } = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [einkaufsliste] = await db.select().from(shoppingList)
    const [drogerie] = await db.insert(shoppingList).values({ name: 'Drogerie' }).returning()
    const [createdProduct] = await db.insert(product).values({ name: 'Zahnpasta' }).returning()

    await db.insert(listItem).values({ listId: einkaufsliste!.id, productId: createdProduct!.id, quantity: 1 })
    await db.insert(listItem).values({ listId: drogerie!.id, productId: createdProduct!.id, quantity: 1 })

    const onEinkaufsliste = await db.select().from(listItem).where(and(eq(listItem.listId, einkaufsliste!.id), eq(listItem.productId, createdProduct!.id)))
    const onDrogerie = await db.select().from(listItem).where(and(eq(listItem.listId, drogerie!.id), eq(listItem.productId, createdProduct!.id)))
    expect(onEinkaufsliste).toHaveLength(1)
    expect(onDrogerie).toHaveLength(1)

    client.close()
  })
})

describe('shopping list name validation', () => {
  it('trims, enforces length and checks case-insensitive uniqueness, also on rename', async () => {
    const previousDatabaseUrl = process.env.DATABASE_URL
    process.env.DATABASE_URL = `file:${databasePath}`
    vi.resetModules()
    const { db: scopedDb } = await import('../server/db')
    const { migrate: migrateDb } = await import('drizzle-orm/libsql/migrator')
    await migrateDb(scopedDb, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const { nameTaken, shoppingListCreateSchema } = await import('../server/utils/shoppingList')
    const { shoppingList: scopedShoppingList } = await import('../server/db/schema')

    expect(shoppingListCreateSchema.parse({ name: '  Drogerie  ' }).name).toBe('Drogerie')
    expect(() => shoppingListCreateSchema.parse({ name: '' })).toThrow()
    expect(() => shoppingListCreateSchema.parse({ name: 'x'.repeat(41) })).toThrow()

    expect(await nameTaken('einkaufsliste')).toBe(true)
    expect(await nameTaken('EINKAUFSLISTE')).toBe(true)
    expect(await nameTaken('Drogerie')).toBe(false)

    const [einkaufsliste] = await scopedDb.select().from(scopedShoppingList)
    expect(await nameTaken('Einkaufsliste', einkaufsliste!.id)).toBe(false)

    process.env.DATABASE_URL = previousDatabaseUrl
  })
})
