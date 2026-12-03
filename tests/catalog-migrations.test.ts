import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { eq, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { category, product } from '../server/db/schema'

const seedCategoryNames = [
  'Obst & Gemüse',
  'Backwaren',
  'Kühlregal',
  'Fleisch & Wurst',
  'Käse',
  'Tiefkühl',
  'Getränke',
  'Nudeln & Reis',
  'Konserven',
  'Gewürze & Backen',
  'Süßes & Snacks',
  'Frühstück',
  'Drogerie',
  'Haushalt',
]

let directory: string
let databasePath: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-catalog-'))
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

describe('catalog migrations', () => {
  it('creates the 14 seed categories on the first migration run', async () => {
    const db = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const rows = await db.select().from(category)
    expect(rows.map(row => row.name).sort()).toEqual([...seedCategoryNames].sort())
  })

  it('never recreates seed categories after they are deleted and migrations run again', async () => {
    const db = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    await db.delete(category)
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const rows = await db.select().from(category)
    expect(rows).toHaveLength(0)
  })

  it('sets a product category to null when its category is deleted', async () => {
    const db = await openDatabase()
    await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })

    const [targetCategory] = await db.select().from(category).where(sql`${category.name} = 'Käse'`)
    const [createdProduct] = await db.insert(product).values({ name: 'Gouda', categoryId: targetCategory.id }).returning()

    await db.delete(category).where(eq(category.id, targetCategory.id))

    const [reloadedProduct] = await db.select().from(product).where(eq(product.id, createdProduct.id))
    expect(reloadedProduct.categoryId).toBeNull()
  })
})
