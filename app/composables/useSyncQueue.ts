import { useOnline } from '@vueuse/core'
import { get, set } from 'idb-keyval'
import { toast } from 'vue-sonner'
import type { QueuedChange, SyncAction, SyncListItem } from '#shared/utils/syncQueue'
import { localDate } from '#shared/utils/listItem'
import { applyQueuedChanges, classifyQueueResponse, collapseQueuedChanges, createdEntryId, remapEntryId, retryDelay } from '#shared/utils/syncQueue'
import { useOfflineStore } from '~/composables/useOfflineStore'

const QUEUE_KEY = 'haze-offline:sync-queue'

interface QueueRequest { method: 'POST' | 'PATCH' | 'DELETE', url: string, body?: Record<string, unknown> }
interface SendResult { status: number | 'network-error', createdId: number | null }

let loadPromise: Promise<void> | null = null
let retryTimer: ReturnType<typeof setTimeout> | null = null

function requestFor(change: QueuedChange): QueueRequest {
  const action = change.action
  switch (action.type) {
    case 'check':
      return { method: 'PATCH', url: `/api/list-items/${action.entryId}`, body: { checked: action.checked } }
    case 'skip':
      return { method: 'PATCH', url: `/api/list-items/${action.entryId}`, body: { skipped: action.skipped } }
    case 'delete':
      return { method: 'DELETE', url: `/api/list-items/${action.entryId}` }
    case 'restore':
      return {
        method: 'POST',
        url: '/api/list-items/restore',
        body: {
          listId: action.listId,
          productId: action.snapshot.productId,
          quantity: action.snapshot.quantity,
          unit: action.snapshot.unit,
          checked: action.snapshot.checked,
          checkedAt: action.snapshot.checkedAt,
          skippedOn: action.snapshot.skippedToday ? localDate(new Date(change.createdAt)) : null,
          createdAt: action.snapshot.createdAt,
        },
      }
    case 'clear-checked':
      return { method: 'POST', url: '/api/list-items/clear-checked', body: { listId: action.listId } }
    case 'quick-add':
      return { method: 'POST', url: '/api/list-items', body: { listId: action.listId, productId: action.productId, quantity: action.quantity, unit: action.unit } }
  }
}

export function useSyncQueue() {
  const isOnline = useOnline()
  const { loggedIn, fetch: refreshSession } = useUserSession()
  const { refresh: refreshOfflineStore } = useOfflineStore()
  const queue = useState<QueuedChange[]>('haze-sync-queue', () => [])
  const syncing = useState('haze-sync-queue-syncing', () => false)
  const started = useState('haze-sync-queue-started', () => false)
  const failedAttempts = useState('haze-sync-queue-failed-attempts', () => 0)
  const syncedAt = useState('haze-sync-queue-synced-at', () => 0)
  const pendingCount = computed(() => queue.value.length)

  async function persist() {
    await set(QUEUE_KEY, JSON.parse(JSON.stringify(queue.value)) as QueuedChange[])
  }

  function load(): Promise<void> {
    if (import.meta.server) return Promise.resolve()
    loadPromise ??= get<QueuedChange[]>(QUEUE_KEY)
      .then((stored) => {
        queue.value = stored ?? []
      })
      .catch(() => undefined)
    return loadPromise
  }

  async function withPendingChanges<T extends SyncListItem>(items: T[], listId: number): Promise<T[]> {
    await load()
    return applyQueuedChanges(items, queue.value, listId) as T[]
  }

  async function enqueue(listId: number, action: SyncAction) {
    await load()
    const change: QueuedChange = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, listId, createdAt: Date.now(), action }
    queue.value = collapseQueuedChanges([...queue.value, change])
    await persist()
  }

  async function sendChange(change: QueuedChange): Promise<SendResult> {
    const request = requestFor(change)
    try {
      const response = await $fetch<{ id?: number } | null>(request.url, { method: request.method, body: request.body })
      return { status: 200, createdId: typeof response?.id === 'number' ? response.id : null }
    }
    catch (error) {
      const status = (error as { statusCode?: number, response?: { status?: number } })?.statusCode
        ?? (error as { response?: { status?: number } })?.response?.status
      return { status: status ?? 'network-error', createdId: null }
    }
  }

  function scheduleRetry() {
    if (retryTimer !== null) clearTimeout(retryTimer)
    failedAttempts.value += 1
    retryTimer = setTimeout(() => {
      retryTimer = null
      processQueue()
    }, retryDelay(failedAttempts.value))
  }

  async function processQueue() {
    await load()
    if (syncing.value || !isOnline.value || !loggedIn.value) return
    if (queue.value.length === 0) {
      await refreshOfflineStore()
      return
    }
    syncing.value = true
    let skipped = 0
    let sent = 0
    let kept = false
    while (queue.value.length > 0 && isOnline.value) {
      const change = queue.value[0]!
      const result = await sendChange(change)
      if (result.status === 401) {
        syncing.value = false
        await refreshSession()
        await navigateTo('/login')
        return
      }
      const outcome = classifyQueueResponse(result.status)
      if (outcome === 'keep') {
        kept = true
        break
      }
      let remaining = queue.value.slice(1)
      const localId = createdEntryId(change.action)
      if (outcome === 'done' && localId !== null && result.createdId !== null) remaining = remapEntryId(remaining, localId, result.createdId)
      queue.value = remaining
      await persist()
      if (outcome === 'drop') skipped += 1
      else sent += 1
    }
    syncing.value = false
    if (sent > 0 || skipped > 0) syncedAt.value = Date.now()
    if (skipped > 0) {
      toast.warning(skipped === 1 ? '1 Änderung übersprungen, Eintrag gibt es nicht mehr.' : `${skipped} Änderungen übersprungen, Eintrag gibt es nicht mehr.`)
    }
    if (kept) {
      scheduleRetry()
      return
    }
    failedAttempts.value = 0
    if (queue.value.length === 0) await refreshOfflineStore()
  }

  function start() {
    if (import.meta.server || started.value) return
    started.value = true
    processQueue()
    watch(isOnline, (online) => {
      if (online) processQueue()
    })
    watch(loggedIn, (value) => {
      if (value) processQueue()
    })
  }

  return { queue, pendingCount, syncing, syncedAt, isOnline, enqueue, withPendingChanges, processQueue, start }
}
