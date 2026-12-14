import { useOnline } from '@vueuse/core'
import { get, set } from 'idb-keyval'
import { toast } from 'vue-sonner'
import type { QueuedChange, SyncAction } from '#shared/utils/syncQueue'
import { classifyQueueResponse, collapseQueuedChanges } from '#shared/utils/syncQueue'

const QUEUE_KEY = 'haze-offline:sync-queue'

interface QueueRequest { method: 'POST' | 'PATCH' | 'DELETE', url: string, body?: unknown }

function requestFor(action: SyncAction): QueueRequest {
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
          skippedOn: action.snapshot.skippedToday ? action.snapshot.checkedAt : null,
          createdAt: action.snapshot.createdAt,
        },
      }
    case 'clear-checked':
      return { method: 'POST', url: '/api/list-items/clear-checked', body: { listId: action.listId } }
    case 'quick-add':
      return { method: 'POST', url: '/api/list-items', body: { listId: action.listId, productId: action.productId } }
  }
}

export function useSyncQueue() {
  const isOnline = useOnline()
  const queue = useState<QueuedChange[]>('haze-sync-queue', () => [])
  const syncing = useState('haze-sync-queue-syncing', () => false)
  const started = useState('haze-sync-queue-started', () => false)
  const pendingCount = computed(() => queue.value.length)

  async function persist() {
    await set(QUEUE_KEY, queue.value)
  }

  async function load() {
    queue.value = (await get<QueuedChange[]>(QUEUE_KEY)) ?? []
  }

  async function enqueue(listId: number, action: SyncAction) {
    const change: QueuedChange = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, listId, createdAt: Date.now(), action }
    queue.value = collapseQueuedChanges([...queue.value, change])
    await persist()
  }

  async function sendChange(change: QueuedChange): Promise<number | 'network-error'> {
    const request = requestFor(change.action)
    try {
      await $fetch(request.url, { method: request.method, body: request.body as Record<string, unknown> | undefined })
      return 200
    }
    catch (error) {
      const status = (error as { statusCode?: number, response?: { status?: number } })?.statusCode
        ?? (error as { response?: { status?: number } })?.response?.status
      if (status === undefined) return 'network-error'
      return status
    }
  }

  async function processQueue() {
    if (syncing.value || !isOnline.value || queue.value.length === 0) return
    syncing.value = true
    let skipped = 0
    while (queue.value.length > 0) {
      if (!isOnline.value) break
      const change = queue.value[0]!
      const status = await sendChange(change)
      if (status === 401) {
        syncing.value = false
        await navigateTo('/login')
        return
      }
      const outcome = classifyQueueResponse(status)
      if (outcome === 'keep') break
      queue.value = queue.value.slice(1)
      await persist()
      if (outcome === 'drop') skipped += 1
    }
    syncing.value = false
    if (skipped > 0) {
      toast.error(skipped === 1 ? '1 Änderung übersprungen, Eintrag gibt es nicht mehr.' : `${skipped} Änderungen übersprungen, Eintrag gibt es nicht mehr.`)
    }
  }

  function start() {
    if (started.value) return
    started.value = true
    load().then(() => {
      if (isOnline.value) processQueue()
    })
    watch(isOnline, (online) => {
      if (online) processQueue()
    })
  }

  return { queue, pendingCount, syncing, isOnline, enqueue, processQueue, start }
}
