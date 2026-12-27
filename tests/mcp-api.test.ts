import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

const toolListSchema = z.object({
  result: z.object({ tools: z.array(z.object({ name: z.string(), inputSchema: z.record(z.string(), z.unknown()) })) }),
})
const toolCallSchema = z.object({
  result: z.object({ isError: z.boolean().optional(), content: z.array(z.object({ text: z.string() })).length(1) }),
})
const initializeSchema = z.object({ result: z.object({ instructions: z.string() }) })

let directory: string
let previousDatabaseUrl: string | undefined
let closeServerClient: (() => void) | null = null

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'haze-mcp-api-'))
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
  const { client, db } = await import('../server/db')
  closeServerClient = () => client.close()
  await client.execute('PRAGMA foreign_keys = ON')
  await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })
  const { product, shoppingList } = await import('../server/db/schema')
  const { createShoppingMcpServer } = await import('../server/utils/shoppingMcpServer')
  const { addToList } = await import('../server/utils/listItem')
  const handler = createMcpHandler(() => createShoppingMcpServer('0.0.0'))

  const [list] = await db.select().from(shoppingList)
  if (!list) throw new Error('The migrations create a first list')

  async function send(method: string, params: Record<string, unknown>): Promise<unknown> {
    const response = await handler.fetch(new Request('http://localhost/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'accept': 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }))
    const body = await response.text()
    const eventData = body.split('\n').find(line => line.startsWith('data: '))
    return JSON.parse(eventData ? eventData.slice('data: '.length) : body)
  }

  async function call(name: string, toolArguments: Record<string, unknown> = {}) {
    const { result } = toolCallSchema.parse(await send('tools/call', { name, arguments: toolArguments }))
    const text = result.content.map(part => part.text).join('')
    return { isError: result.isError ?? false, text }
  }

  async function read(name: string, toolArguments: Record<string, unknown> = {}): Promise<unknown> {
    return JSON.parse((await call(name, toolArguments)).text)
  }

  async function createProduct(name: string): Promise<number> {
    const [created] = await db.insert(product).values({ name }).returning()
    if (!created) throw new Error(`Product ${name} was not created`)
    return created.id
  }

  return { client, listId: list.id, send, call, read, createProduct, addToList }
}

describe('MCP server', () => {
  it('offers the six tools and tells the client to ask before writing', async () => {
    const { send } = await loadServer()

    const { result } = toolListSchema.parse(await send('tools/list', {}))
    expect(result.tools.map(tool => tool.name)).toEqual([
      'get_lists', 'get_list_items', 'get_products', 'add_list_items', 'update_list_item', 'remove_list_item',
    ])

    const initialized = initializeSchema.parse(await send('initialize', {
      protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' },
    }))
    expect(initialized.result.instructions).toContain('only after the user has agreed')
  })

  it('reads lists, entries and products', async () => {
    const { listId, read, createProduct, addToList } = await loadServer()
    const flourId = await createProduct('Mehl')
    await createProduct('Äpfel')
    await addToList(listId, flourId, { quantity: 1, unit: 'kg' })

    expect(await read('get_lists')).toEqual([{ listId, name: 'Einkaufsliste', openCount: 1 }])
    expect(await read('get_products')).toEqual(['Äpfel', 'Mehl'])
    expect(await read('get_list_items', { listId })).toMatchObject([{ name: 'Mehl', quantity: 1, unit: 'kg', checked: false }])
  })

  it('reuses products, adds up the same unit and creates what was asked for', async () => {
    const { listId, read, createProduct, addToList } = await loadServer()
    const onionId = await createProduct('Zwiebel')
    await addToList(listId, onionId, { quantity: 1, unit: null })

    const result = await read('add_list_items', { listId, items: [
      { name: 'zwiebel', quantity: 2 },
      { name: 'Hackfleisch', quantity: 500, unit: 'g', createProduct: true },
    ] })

    expect(result).toMatchObject({
      saved: true,
      createdProducts: ['Hackfleisch'],
      items: [{ name: 'Zwiebel', quantity: 3, unit: null }, { name: 'Hackfleisch', quantity: 500, unit: 'g' }],
    })
    expect(await read('get_products')).toEqual(['Hackfleisch', 'Zwiebel'])
  })

  it('saves nothing when one name is unknown and one unit differs, and reports both', async () => {
    const { listId, call, read, createProduct, addToList } = await loadServer()
    const flourId = await createProduct('Mehl')
    await addToList(listId, flourId, { quantity: 1, unit: 'kg' })
    const before = await read('get_list_items', { listId })

    const { isError, text } = await call('add_list_items', { listId, items: [
      { name: 'Hackfleisch', quantity: 500, unit: 'g', createProduct: true },
      { name: 'Mehl', quantity: 500, unit: 'g' },
      { name: 'Tomaten', quantity: 4 },
    ] })

    expect(isError).toBe(true)
    expect(JSON.parse(text)).toEqual({ saved: false, problems: [
      { kind: 'unitConflictOnList', name: 'Mehl', listQuantity: 1, listUnit: 'kg', requestedUnit: 'g' },
      { kind: 'unknownProduct', name: 'Tomaten' },
    ] })
    expect(await read('get_list_items', { listId })).toEqual(before)
    expect(await read('get_products')).toEqual(['Mehl'])
  })

  it('keeps every quantity when calls arrive at the same time', async () => {
    const { listId, call, read, createProduct, addToList } = await loadServer()
    await createProduct('Zwiebel')
    const itemId = await addToList(listId, await createProduct('Mehl'), { quantity: 1, unit: 'kg' })

    const results = await Promise.all([
      ...[1, 2, 3, 4, 5].map(quantity => call('add_list_items', { listId, items: [{ name: 'Zwiebel', quantity }] })),
      call('add_list_items', { listId, items: [{ name: 'Tomaten' }] }),
      call('update_list_item', { itemId, quantity: 500, unit: 'g' }),
    ])

    expect(results.map(result => result.isError)).toEqual([false, false, false, false, false, true, false])
    expect(await read('get_list_items', { listId })).toMatchObject([
      { name: 'Mehl', quantity: 500, unit: 'g' },
      { name: 'Zwiebel', quantity: 15, unit: null },
    ])
  })

  it('sets and removes an entry', async () => {
    const { listId, read, createProduct, addToList } = await loadServer()
    const flourId = await createProduct('Mehl')
    const itemId = await addToList(listId, flourId, { quantity: 1, unit: 'kg' })

    expect(await read('update_list_item', { itemId, quantity: 1500, unit: 'g' })).toMatchObject({ itemId, quantity: 1500, unit: 'g' })
    expect(await read('remove_list_item', { itemId })).toEqual({ removed: true, itemId })
    expect(await read('get_list_items', { listId })).toEqual([])
  })

  it('logs an unexpected failure but not an unknown id', async () => {
    const { client, call } = await loadServer()
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await call('remove_list_item', { itemId: 999 })
    expect(log).not.toHaveBeenCalled()

    await client.execute('DROP TABLE list_item')
    expect((await call('remove_list_item', { itemId: 1 })).isError).toBe(true)
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
  })

  it('answers unknown ids and invalid input with an error', async () => {
    const { listId, call } = await loadServer()

    expect(await call('get_list_items', { listId: 999 })).toEqual({ isError: true, text: 'Liste nicht gefunden.' })
    expect(await call('add_list_items', { listId: 999, items: [{ name: 'Mehl' }] })).toEqual({ isError: true, text: 'Liste nicht gefunden.' })
    expect(await call('update_list_item', { itemId: 999, quantity: 1, unit: null })).toEqual({ isError: true, text: 'Eintrag nicht gefunden.' })
    expect(await call('remove_list_item', { itemId: 999 })).toEqual({ isError: true, text: 'Eintrag nicht gefunden.' })
    expect((await call('add_list_items', { listId, items: [{ name: 'Mehl', quantity: 0 }] })).isError).toBe(true)
    expect((await call('add_list_items', { listId, items: [{ name: 'Mehl', unit: 'EL' }] })).isError).toBe(true)
  })
})
