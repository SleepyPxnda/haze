import { describe, expect, it } from 'vitest'
import { applyQueuedChanges, applySyncAction, classifyQueueResponse, collapseQueuedChanges } from '#shared/utils/syncQueue'
import type { QueuedChange, SyncListItem } from '#shared/utils/syncQueue'

function item(overrides: Partial<SyncListItem> = {}): SyncListItem {
  return {
    id: 1,
    productId: 10,
    productName: 'Milch',
    categoryId: null,
    categoryName: null,
    quantity: 1,
    unit: null,
    checked: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    checkedAt: null,
    skippedToday: false,
    ...overrides,
  }
}

describe('applySyncAction', () => {
  it('checks and clears a pending skip', () => {
    const items = [item({ skippedToday: true })]
    const result = applySyncAction(items, { type: 'check', entryId: 1, checked: true })
    expect(result[0]!.checked).toBe(true)
    expect(result[0]!.skippedToday).toBe(false)
  })

  it('unchecks without touching skippedToday', () => {
    const items = [item({ checked: true })]
    const result = applySyncAction(items, { type: 'check', entryId: 1, checked: false })
    expect(result[0]!.checked).toBe(false)
  })

  it('toggles heute nicht', () => {
    const items = [item()]
    const result = applySyncAction(items, { type: 'skip', entryId: 1, skipped: true })
    expect(result[0]!.skippedToday).toBe(true)
  })

  it('deletes an entry', () => {
    const items = [item(), item({ id: 2 })]
    const result = applySyncAction(items, { type: 'delete', entryId: 1, snapshot: item() })
    expect(result.map(row => row.id)).toEqual([2])
  })

  it('restores an entry at its original position by createdAt', () => {
    const items = [item({ id: 1, createdAt: '2026-01-01T00:00:00.000Z' }), item({ id: 3, createdAt: '2026-01-03T00:00:00.000Z' })]
    const snapshot = item({ id: 2, createdAt: '2026-01-02T00:00:00.000Z' })
    const result = applySyncAction(items, { type: 'restore', listId: 1, snapshot })
    expect(result.map(row => row.id)).toEqual([1, 2, 3])
  })

  it('restore is idempotent when the entry already exists', () => {
    const items = [item({ id: 1 })]
    const result = applySyncAction(items, { type: 'restore', listId: 1, snapshot: item({ id: 1 }) })
    expect(result).toHaveLength(1)
  })

  it('clears checked entries', () => {
    const items = [item({ id: 1, checked: true }), item({ id: 2, checked: false })]
    const result = applySyncAction(items, { type: 'clear-checked', listId: 1 })
    expect(result.map(row => row.id)).toEqual([2])
  })

  it('quick-add inserts a new entry for an unknown product', () => {
    const items = [item({ id: 1, productId: 10 })]
    const result = applySyncAction(items, { type: 'quick-add', listId: 1, tempId: -1, productId: 20, productName: 'Butter', categoryId: null, categoryName: null, quantity: 2, unit: null })
    expect(result).toHaveLength(2)
    expect(result[1]).toMatchObject({ id: -1, productId: 20, quantity: 2 })
  })

  it('quick-add merges quantities for an existing open product', () => {
    const items = [item({ id: 1, productId: 10, quantity: 2, unit: 'kg' })]
    const result = applySyncAction(items, { type: 'quick-add', listId: 1, tempId: -1, productId: 10, productName: 'Milch', categoryId: null, categoryName: null, quantity: 1, unit: 'kg' })
    expect(result).toHaveLength(1)
    expect(result[0]!.quantity).toBe(3)
  })

  it('quick-add on a checked item reopens it with the incoming quantity', () => {
    const items = [item({ id: 1, productId: 10, quantity: 2, checked: true })]
    const result = applySyncAction(items, { type: 'quick-add', listId: 1, tempId: -1, productId: 10, productName: 'Milch', categoryId: null, categoryName: null, quantity: 1, unit: null })
    expect(result[0]!.checked).toBe(false)
    expect(result[0]!.quantity).toBe(1)
  })
})

describe('applyQueuedChanges', () => {
  it('applies only changes for the given list, in order', () => {
    const items = [item({ id: 1 })]
    const changes: QueuedChange[] = [
      { id: 'a', listId: 1, createdAt: 1, action: { type: 'check', entryId: 1, checked: true } },
      { id: 'b', listId: 2, createdAt: 2, action: { type: 'check', entryId: 1, checked: false } },
    ]
    const result = applyQueuedChanges(items, changes, 1)
    expect(result[0]!.checked).toBe(true)
  })
})

describe('collapseQueuedChanges', () => {
  it('collapses a check then uncheck of the same entry into the latest action', () => {
    const changes: QueuedChange[] = [
      { id: 'a', listId: 1, createdAt: 1, action: { type: 'check', entryId: 1, checked: true } },
      { id: 'b', listId: 1, createdAt: 2, action: { type: 'check', entryId: 1, checked: false } },
    ]
    const result = collapseQueuedChanges(changes)
    expect(result).toHaveLength(1)
    expect(result[0]!.id).toBe('b')
  })

  it('keeps ordering of unrelated actions', () => {
    const changes: QueuedChange[] = [
      { id: 'a', listId: 1, createdAt: 1, action: { type: 'check', entryId: 1, checked: true } },
      { id: 'b', listId: 1, createdAt: 2, action: { type: 'skip', entryId: 2, skipped: true } },
      { id: 'c', listId: 1, createdAt: 3, action: { type: 'check', entryId: 1, checked: false } },
    ]
    const result = collapseQueuedChanges(changes)
    expect(result.map(change => change.id)).toEqual(['c', 'b'])
  })

  it('does not collapse delete or quick-add actions', () => {
    const changes: QueuedChange[] = [
      { id: 'a', listId: 1, createdAt: 1, action: { type: 'delete', entryId: 1, snapshot: item({ id: 1 }) } },
      { id: 'b', listId: 1, createdAt: 2, action: { type: 'delete', entryId: 2, snapshot: item({ id: 2 }) } },
    ]
    const result = collapseQueuedChanges(changes)
    expect(result).toHaveLength(2)
  })
})

describe('classifyQueueResponse', () => {
  it('drops on 404', () => {
    expect(classifyQueueResponse(404)).toBe('drop')
  })

  it('keeps queued on a network error', () => {
    expect(classifyQueueResponse('network-error')).toBe('keep')
  })

  it('keeps queued on a server error', () => {
    expect(classifyQueueResponse(500)).toBe('keep')
    expect(classifyQueueResponse(503)).toBe('keep')
  })

  it('treats success as done', () => {
    expect(classifyQueueResponse(200)).toBe('done')
  })

  it('drops other client errors', () => {
    expect(classifyQueueResponse(400)).toBe('drop')
  })
})
