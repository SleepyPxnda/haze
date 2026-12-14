import type { Unit } from './quickInput'
import { mergeQuantity } from './quickInput'

export interface SyncListItem {
  id: number
  productId: number
  productName: string
  categoryId: number | null
  categoryName: string | null
  quantity: number
  unit: Unit | null
  checked: boolean
  createdAt: string
  checkedAt: string | null
  skippedToday: boolean
}

export type SyncAction =
  | { type: 'check', entryId: number, checked: boolean }
  | { type: 'skip', entryId: number, skipped: boolean }
  | { type: 'delete', entryId: number, snapshot: SyncListItem }
  | { type: 'restore', listId: number, snapshot: SyncListItem }
  | { type: 'clear-checked', listId: number }
  | { type: 'quick-add', listId: number, tempId: number, productId: number, productName: string, categoryId: number | null, categoryName: string | null, quantity: number, unit: Unit | null }

export interface QueuedChange {
  id: string
  listId: number
  createdAt: number
  action: SyncAction
}

export function applySyncAction(items: SyncListItem[], action: SyncAction): SyncListItem[] {
  switch (action.type) {
    case 'check': {
      return items.map(item => item.id === action.entryId
        ? { ...item, checked: action.checked, skippedToday: action.checked ? false : item.skippedToday, checkedAt: action.checked ? new Date().toISOString() : null }
        : item)
    }
    case 'skip': {
      return items.map(item => item.id === action.entryId ? { ...item, skippedToday: action.skipped } : item)
    }
    case 'delete': {
      return items.filter(item => item.id !== action.entryId)
    }
    case 'restore': {
      if (items.some(item => item.id === action.snapshot.id)) return items
      const laterIndex = items.findIndex(item => item.createdAt > action.snapshot.createdAt)
      return laterIndex === -1 ? [...items, action.snapshot] : [...items.slice(0, laterIndex), action.snapshot, ...items.slice(laterIndex)]
    }
    case 'clear-checked': {
      return items.filter(item => !item.checked)
    }
    case 'quick-add': {
      const existingIndex = items.findIndex(item => item.productId === action.productId)
      if (existingIndex === -1) {
        const created: SyncListItem = {
          id: action.tempId,
          productId: action.productId,
          productName: action.productName,
          categoryId: action.categoryId,
          categoryName: action.categoryName,
          quantity: action.quantity,
          unit: action.unit,
          checked: false,
          createdAt: new Date().toISOString(),
          checkedAt: null,
          skippedToday: false,
        }
        return [...items, created]
      }
      const existing = items[existingIndex]!
      const merged = mergeQuantity(existing, { quantity: action.quantity, unit: action.unit })
      return items.map((item, index) => index === existingIndex ? { ...item, quantity: merged.quantity, unit: merged.unit, checked: merged.checked, skippedToday: merged.checked ? false : item.skippedToday } : item)
    }
  }
}

export function applyQueuedChanges(items: SyncListItem[], changes: QueuedChange[], listId: number): SyncListItem[] {
  return changes.filter(change => change.listId === listId).reduce((current, change) => applySyncAction(current, change.action), items)
}

function sameTarget(first: SyncAction, second: SyncAction): boolean {
  if (first.type === 'check' && second.type === 'check') return first.entryId === second.entryId
  if (first.type === 'skip' && second.type === 'skip') return first.entryId === second.entryId
  return false
}

export function collapseQueuedChanges(changes: QueuedChange[]): QueuedChange[] {
  return changes.filter((change, index) => !changes.slice(index + 1).some(later => sameTarget(change.action, later.action)))
}

function remapAction(action: SyncAction, fromId: number, toId: number): SyncAction {
  switch (action.type) {
    case 'check':
    case 'skip':
    case 'delete':
      if (action.entryId !== fromId) return action
      return action.type === 'delete'
        ? { ...action, entryId: toId, snapshot: { ...action.snapshot, id: toId } }
        : { ...action, entryId: toId }
    case 'restore':
      return action.snapshot.id === fromId ? { ...action, snapshot: { ...action.snapshot, id: toId } } : action
    case 'quick-add':
      return action.tempId === fromId ? { ...action, tempId: toId } : action
    case 'clear-checked':
      return action
  }
}

export function remapEntryId(changes: QueuedChange[], fromId: number, toId: number): QueuedChange[] {
  if (fromId === toId) return changes
  return changes.map(change => ({ ...change, action: remapAction(change.action, fromId, toId) }))
}

export function createdEntryId(action: SyncAction): number | null {
  if (action.type === 'quick-add') return action.tempId
  if (action.type === 'restore') return action.snapshot.id
  return null
}

export function retryDelay(failedAttempts: number): number {
  return Math.min(2000 * 2 ** Math.max(failedAttempts - 1, 0), 60000)
}

export type ResponseOutcome = 'drop' | 'keep' | 'done'

export function classifyQueueResponse(status: number | 'network-error'): ResponseOutcome {
  if (status === 'network-error') return 'keep'
  if (status === 404) return 'drop'
  if (status >= 200 && status < 300) return 'done'
  if (status >= 500) return 'keep'
  return 'drop'
}
