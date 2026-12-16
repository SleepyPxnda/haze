import { describe, expect, it } from 'vitest'
import { offlineApiUrls, offlinePageUrls } from '#shared/utils/offlineStore'

describe('offlinePageUrls', () => {
  it('lists every page that must open offline, the route once per list', () => {
    expect(offlinePageUrls([{ id: 1 }, { id: 2 }], [{ id: 7 }])).toEqual([
      '/',
      '/products',
      '/stores',
      '/shop/7',
      '/shop/7?list=1',
      '/shop/7?list=2',
      '/stores/7/plan',
    ])
  })

  it('keeps the fixed pages without stores', () => {
    expect(offlinePageUrls([{ id: 1 }], [])).toEqual(['/', '/products', '/stores'])
  })
})

describe('offlineApiUrls', () => {
  it('lists the reads the pages make, in the form the pages request them', () => {
    expect(offlineApiUrls([{ id: 1 }, { id: 2 }], [{ id: 7 }, { id: 8 }])).toEqual([
      '/api/categories',
      '/api/products',
      '/api/list-items?list=1',
      '/api/list-items?list=2',
      '/api/stores/7',
      '/api/stores/8',
    ])
  })
})
