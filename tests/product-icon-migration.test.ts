import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

const addProductIconTag = '0018_add_product_icon'
const migrationsFolder = resolve(process.cwd(), 'drizzle')
const journalSchema = z.looseObject({ entries: z.array(z.looseObject({ tag: z.string() })) })

let directory: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-product-icon-migration-'))
})

afterEach(() => {
  rmSync(directory, { recursive: true, force: true })
})

function migrationsBeforeIcon(): string {
  const folder = join(directory, 'migrations')
  cpSync(migrationsFolder, folder, { recursive: true })
  const journalPath = join(folder, 'meta', '_journal.json')
  const journal = journalSchema.parse(JSON.parse(readFileSync(journalPath, 'utf8')))
  const cutoffIndex = journal.entries.findIndex(entry => entry.tag === addProductIconTag)
  writeFileSync(journalPath, JSON.stringify({ ...journal, entries: journal.entries.slice(0, cutoffIndex) }))
  return folder
}

describe('product icon migration', () => {
  it('keeps every product of a v0.5.0 database unchanged and leaves the icon automatic', async () => {
    const client = createClient({ url: `file:${join(directory, 'test.db')}` })
    const db = drizzle(client)
    await migrate(db, { migrationsFolder: migrationsBeforeIcon() })
    await client.execute('INSERT INTO product (name) VALUES (\'Äpfel\'), (\'Hummus\'), (\'Tortilla-Wraps\')')
    const before = await client.execute('SELECT id, name, created_at FROM product ORDER BY id')

    await migrate(db, { migrationsFolder })

    const after = await client.execute('SELECT id, name, created_at FROM product ORDER BY id')
    const icons = await client.execute('SELECT icon FROM product')
    client.close()
    expect(after.rows.map(row => ({ ...row }))).toEqual(before.rows.map(row => ({ ...row })))
    expect(icons.rows.map(row => row.icon)).toEqual([null, null, null])
  })
})
