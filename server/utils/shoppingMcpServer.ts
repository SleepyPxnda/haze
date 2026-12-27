import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { addListItems, listItemAdditionSchema, listItemAmountSchema, loadListItems, removeListItem, setListItemAmount } from './listItem'
import { loadProductNames } from './product'
import { createSerialQueue } from './serialQueue'
import { ensureListExists, loadListSummaries } from './shoppingList'

const instructions = `haze is a shopping list app. Use these tools to put ingredients on a shopping list.

Work in this order:
1. Read first: get_lists, get_list_items for the chosen list, and get_products.
2. Propose the full list of items with quantities and units, and say which products would be newly created. Reuse existing product names from get_products whenever they mean the same thing, for example "Tomate" instead of "Tomaten".
3. Write only after the user has agreed to the proposal.

Units are g, kg, ml, l, pack, or null for pieces. Convert spoons and pinches to one of these units, or leave the ingredient out. Product names are German.`

const itemIdSchema = z.number().int().positive().describe('Id of the entry, from get_list_items')
const listIdSchema = z.number().int().positive().describe('Id of the list, from get_lists')

const runWriteInOrder = createSerialQueue()

type LoadedListItem = Awaited<ReturnType<typeof loadListItems>>[number]

function describeItem(item: LoadedListItem) {
  return {
    itemId: item.id,
    name: item.productName,
    quantity: item.quantity,
    unit: item.unit,
    checked: item.checked,
    skippedToday: item.skippedToday,
  }
}

function jsonResult(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }] }
}

function isExpectedError(error: unknown): boolean {
  return error instanceof Error && 'statusCode' in error && Number(error.statusCode) < 500
}

async function answer(loadValue: () => Promise<unknown>) {
  try {
    return jsonResult(await loadValue())
  }
  catch (error) {
    if (!isExpectedError(error)) console.error('[haze] MCP-Werkzeug fehlgeschlagen', error)
    throw error
  }
}

export function createShoppingMcpServer(version: string): McpServer {
  const server = new McpServer({ name: 'haze', version }, { instructions })

  server.registerTool('get_lists', {
    description: 'Get all shopping lists with their number of open entries.',
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, () => answer(async () => {
    const lists = await loadListSummaries()
    return lists.map(list => ({ listId: list.id, name: list.name, openCount: list.openCount }))
  }))

  server.registerTool('get_list_items', {
    description: 'Get the entries of one shopping list with quantity, unit and status. "checked" means already in the cart.',
    inputSchema: z.object({ listId: listIdSchema }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, ({ listId }) => answer(async () => {
    await ensureListExists(listId)
    const items = await loadListItems(listId)
    return items.map(describeItem)
  }))

  server.registerTool('get_products', {
    description: 'Get the names of all known products. Compare with these names before adding entries.',
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, () => answer(loadProductNames))

  server.registerTool('add_list_items', {
    description: 'Add several entries to a shopping list at once, after the user agreed. Quantities with the same unit are added to an open entry. If any product is unknown or any unit differs from the open entry, nothing is saved and all problems are returned. Resolve a unit conflict by converting to the unit on the list, or with update_list_item.',
    inputSchema: z.object({ listId: listIdSchema, items: z.array(listItemAdditionSchema).min(1) }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, async ({ listId, items }) => {
    let saved = true
    const response = await answer(async () => {
      const result = await runWriteInOrder(() => addListItems(listId, items))
      saved = result.saved
      return result.saved ? { ...result, items: result.items.map(describeItem) } : result
    })
    return { ...response, isError: !saved }
  })

  server.registerTool('update_list_item', {
    description: 'Replace quantity and unit of one entry. The given quantity is the new total, it is not added.',
    inputSchema: listItemAmountSchema.extend({ itemId: itemIdSchema }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, ({ itemId, quantity, unit }) => answer(async () => {
    const updated = await runWriteInOrder(() => setListItemAmount(itemId, { quantity, unit }))
    return describeItem(updated)
  }))

  server.registerTool('remove_list_item', {
    description: 'Remove one entry from its shopping list. The product itself stays known.',
    inputSchema: z.object({ itemId: itemIdSchema }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, ({ itemId }) => answer(async () => {
    await runWriteInOrder(() => removeListItem(itemId))
    return { removed: true, itemId }
  }))

  return server
}
