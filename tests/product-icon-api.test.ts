import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { eq } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

interface RouteEvent { params?: Record<string, string>, query?: Record<string, string>, body?: unknown }
type RouteHandler = (event: RouteEvent) => Promise<unknown>

const productRowSchema = z.object({ id: z.number(), name: z.string(), icon: z.string().nullable() })

let directory: string
let previousDatabaseUrl: string | undefined
let closeServerClient: (() => void) | null = null

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-product-icon-api-'))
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
  process.env.DATABASE_URL = `file:${join(directory, 'test.db')}`
  vi.resetModules()
  vi.stubGlobal('createError', (input: { statusCode: number, statusMessage: string }) => Object.assign(new Error(input.statusMessage), input))
  vi.stubGlobal('defineEventHandler', (handler: RouteHandler) => handler)
  vi.stubGlobal('readValidatedBody', async (event: RouteEvent, parse: (body: unknown) => unknown) => parse(event.body))
  vi.stubGlobal('getValidatedRouterParams', async (event: RouteEvent, parse: (params: unknown) => unknown) => parse(event.params))
  vi.stubGlobal('getValidatedQuery', async (event: RouteEvent, parse: (query: unknown) => unknown) => parse(event.query ?? {}))
  const { client, db } = await import('../server/db')
  closeServerClient = () => client.close()
  await client.execute('PRAGMA foreign_keys = ON')
  await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })
  const { product, shoppingList } = await import('../server/db/schema')
  const { productSchema } = await import('../server/utils/product')
  vi.stubGlobal('productSchema', productSchema)
  const { addToList, loadListItem, loadListItems } = await import('../server/utils/listItem')
  const createRoute: RouteHandler = (await import('../server/api/products/index.post')).default as never
  const updateRoute: RouteHandler = (await import('../server/api/products/[id].patch')).default as never
  const listRoute: RouteHandler = (await import('../server/api/products/index.get')).default as never

  return {
    db,
    product,
    shoppingList,
    addToList,
    loadListItem,
    loadListItems,
    create: async (body: unknown) => productRowSchema.parse(await createRoute({ body })),
    update: async (id: number, body: unknown) => productRowSchema.parse(await updateRoute({ params: { id: String(id) }, body })),
    list: async () => z.array(productRowSchema).parse(await listRoute({})),
  }
}

describe('product icon routes', () => {
  it('stores a chosen icon and returns it with the products', async () => {
    const server = await loadServer()
    await server.create({ name: 'Hummus', icon: 'bean' })
    await server.create({ name: 'Milch' })
    expect((await server.list()).map(({ name, icon }) => ({ name, icon }))).toEqual([{ name: 'Hummus', icon: 'bean' }, { name: 'Milch', icon: null }])
  })

  it('keeps the choice when the update has no icon and resets it with null', async () => {
    const server = await loadServer()
    const { id } = await server.create({ name: 'Hummus', icon: 'bean' })
    expect(await server.update(id, { name: 'Hummus Natur' })).toMatchObject({ name: 'Hummus Natur', icon: 'bean' })
    expect(await server.update(id, { name: 'Hummus Natur', icon: 'gift' })).toMatchObject({ icon: 'gift' })
    expect(await server.update(id, { name: 'Hummus Natur', icon: null })).toMatchObject({ icon: null })
  })

  it.each(['rocket', '', 'shopping-basket', 7])('rejects the icon %s and changes nothing', async (icon) => {
    const server = await loadServer()
    const { id } = await server.create({ name: 'Hummus', icon: 'bean' })
    await expect(server.create({ name: 'Milch', icon })).rejects.toThrow(z.ZodError)
    await expect(server.update(id, { name: 'Neu', icon })).rejects.toThrow(z.ZodError)
    expect((await server.list()).map(({ name, icon: stored }) => ({ name, stored }))).toEqual([{ name: 'Hummus', stored: 'bean' }])
  })

  it('returns the icon with list entries', async () => {
    const server = await loadServer()
    const { id } = await server.create({ name: 'Hummus', icon: 'bean' })
    const [list] = await server.db.select().from(server.shoppingList)
    if (!list) throw new Error('The migrations create a first list')
    const itemId = await server.addToList(list.id, id, { quantity: 1, unit: null })
    expect(await server.loadListItem(itemId)).toMatchObject({ productName: 'Hummus', icon: 'bean' })
    await server.db.update(server.product).set({ icon: null }).where(eq(server.product.id, id))
    expect(await server.loadListItems(list.id)).toMatchObject([{ productName: 'Hummus', icon: null }])
  })
})
