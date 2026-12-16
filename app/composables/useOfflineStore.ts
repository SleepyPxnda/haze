import type { OfflineListRow, OfflineStoreRow } from '#shared/utils/offlineStore'
import { offlineApiUrls, offlinePageUrls } from '#shared/utils/offlineStore'

const API_CACHE = 'api-cache'
const PAGES_CACHE = 'pages-cache'

async function store(cache: Cache, url: string, accept: string): Promise<Response | null> {
  try {
    const response = await fetch(url, { headers: { accept }, credentials: 'same-origin', cache: 'no-store' })
    if (!response.ok || response.redirected) return null
    await cache.put(url, response.clone())
    return response
  }
  catch {
    return null
  }
}

export function useOfflineStore() {
  const refreshing = useState('haze-offline-store-refreshing', () => false)

  async function refresh() {
    if (import.meta.server || refreshing.value || !('caches' in window) || !navigator.onLine) return
    refreshing.value = true
    try {
      const apiCache = await caches.open(API_CACHE)
      const pagesCache = await caches.open(PAGES_CACHE)
      const [listsResponse, storesResponse] = await Promise.all([
        store(apiCache, '/api/lists', 'application/json'),
        store(apiCache, '/api/stores', 'application/json'),
      ])
      if (!listsResponse || !storesResponse) return
      const lists = await listsResponse.json() as OfflineListRow[]
      const stores = await storesResponse.json() as OfflineStoreRow[]
      await Promise.all(offlineApiUrls(lists, stores).map(url => store(apiCache, url, 'application/json')))
      for (const url of offlinePageUrls(lists, stores)) await store(pagesCache, url, 'text/html')
    }
    finally {
      refreshing.value = false
    }
  }

  return { refresh }
}
