export interface OfflineListRow { id: number }
export interface OfflineStoreRow { id: number }

export function offlinePageUrls(lists: OfflineListRow[], stores: OfflineStoreRow[]): string[] {
  return [
    '/',
    '/products',
    '/stores',
    ...stores.flatMap(storeRow => [
      `/shop/${storeRow.id}`,
      ...lists.map(listRow => `/shop/${storeRow.id}?list=${listRow.id}`),
      `/stores/${storeRow.id}/plan`,
    ]),
  ]
}

export function offlineApiUrls(lists: OfflineListRow[], stores: OfflineStoreRow[]): string[] {
  return [
    '/api/categories',
    '/api/products',
    ...lists.map(listRow => `/api/list-items?list=${listRow.id}`),
    ...stores.map(storeRow => `/api/stores/${storeRow.id}`),
  ]
}
