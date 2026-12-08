import { describe, expect, it } from 'vitest'
import { isSkippedToday, localDate } from '../shared/utils/listItem'

describe('localDate', () => {
  it('formats the local calendar date with zero-padded month and day', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59, 59))).toBe('2026-01-05')
  })

  it('stays on the same local day just before midnight', () => {
    expect(localDate(new Date(2026, 2, 31, 23, 59, 59))).toBe('2026-03-31')
  })

  it('moves to the next local day right after midnight', () => {
    expect(localDate(new Date(2026, 3, 1, 0, 0, 0))).toBe('2026-04-01')
  })
})

describe('isSkippedToday', () => {
  it('is true when skippedOn is today', () => {
    expect(isSkippedToday('2026-01-05', '2026-01-05')).toBe(true)
  })

  it('is false when skippedOn is yesterday', () => {
    expect(isSkippedToday('2026-01-04', '2026-01-05')).toBe(false)
  })

  it('is false when skippedOn is null', () => {
    expect(isSkippedToday(null, '2026-01-05')).toBe(false)
  })
})
