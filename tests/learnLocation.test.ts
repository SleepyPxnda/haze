import { describe, expect, it } from 'vitest'
import { markAsked, shouldAskForLocation } from '../shared/utils/learnLocation'

describe('shouldAskForLocation', () => {
  it('asks for an unknown product not asked yet this session', () => {
    expect(shouldAskForLocation(1, true, new Set())).toBe(true)
  })

  it('does not ask for a known product', () => {
    expect(shouldAskForLocation(1, false, new Set())).toBe(false)
  })

  it('does not ask again once the product was asked this session', () => {
    expect(shouldAskForLocation(1, true, new Set([1]))).toBe(false)
  })

  it('still asks for a different unknown product even if another was asked', () => {
    expect(shouldAskForLocation(2, true, new Set([1]))).toBe(true)
  })
})

describe('markAsked', () => {
  it('adds the product id without mutating the original set', () => {
    const asked = new Set([1])
    const next = markAsked(2, asked)
    expect(asked.has(2)).toBe(false)
    expect(next.has(1)).toBe(true)
    expect(next.has(2)).toBe(true)
  })

  it('is idempotent for an already asked product', () => {
    const asked = new Set([1])
    const next = markAsked(1, asked)
    expect(next).toEqual(new Set([1]))
  })
})
