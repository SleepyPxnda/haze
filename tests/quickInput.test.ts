import { describe, expect, it } from 'vitest'
import { formatQuantity, mergeQuantity, parseQuickInput } from '../shared/utils/quickInput'

describe('parseQuickInput', () => {
  it('parses a bare quantity and name', () => {
    expect(parseQuickInput('2 Milch')).toEqual({ quantity: 2, unit: null, name: 'Milch' })
  })

  it('parses a quantity with a weight unit', () => {
    expect(parseQuickInput('500 g Hack')).toEqual({ quantity: 500, unit: 'g', name: 'Hack' })
  })

  it('parses a decimal quantity with a comma and a volume unit', () => {
    expect(parseQuickInput('1,5 l Wasser')).toEqual({ quantity: 1.5, unit: 'l', name: 'Wasser' })
  })

  it('parses a decimal quantity with a dot', () => {
    expect(parseQuickInput('1.5 l Wasser')).toEqual({ quantity: 1.5, unit: 'l', name: 'Wasser' })
  })

  it('defaults the quantity to 1 without a leading number', () => {
    expect(parseQuickInput('Milch')).toEqual({ quantity: 1, unit: null, name: 'Milch' })
  })

  it('treats a trailing "x" after the quantity as part of the quantity', () => {
    expect(parseQuickInput('2x Milch')).toEqual({ quantity: 2, unit: null, name: 'Milch' })
  })

  it('is case-insensitive for the unit', () => {
    expect(parseQuickInput('2 KG Mehl')).toEqual({ quantity: 2, unit: 'kg', name: 'Mehl' })
  })

  it('maps "Pck" to the pack unit', () => {
    expect(parseQuickInput('3 Pck Joghurt')).toEqual({ quantity: 3, unit: 'pack', name: 'Joghurt' })
  })

  it('keeps a word after the number that is not a unit as part of the name', () => {
    expect(parseQuickInput('3 Eier groß')).toEqual({ quantity: 3, unit: null, name: 'Eier groß' })
  })

  it('returns null for an empty input', () => {
    expect(parseQuickInput('')).toBeNull()
  })

  it('returns null for an input that is only whitespace', () => {
    expect(parseQuickInput('   ')).toBeNull()
  })

  it('returns null when only a quantity and unit were entered without a name', () => {
    expect(parseQuickInput('500 g')).toBeNull()
  })
})

describe('mergeQuantity', () => {
  it('adds quantities when both entries have no unit', () => {
    expect(mergeQuantity({ quantity: 1, unit: null, checked: false }, { quantity: 2, unit: null })).toEqual({ quantity: 3, unit: null, checked: false })
  })

  it('adds quantities when both entries share the same unit', () => {
    expect(mergeQuantity({ quantity: 500, unit: 'g', checked: false }, { quantity: 250, unit: 'g' })).toEqual({ quantity: 750, unit: 'g', checked: false })
  })

  it('replaces quantity and unit when the unit differs', () => {
    expect(mergeQuantity({ quantity: 2, unit: null, checked: false }, { quantity: 500, unit: 'g' })).toEqual({ quantity: 500, unit: 'g', checked: false })
  })

  it('unchecks a checked entry and takes the incoming quantity', () => {
    expect(mergeQuantity({ quantity: 1, unit: null, checked: true }, { quantity: 2, unit: null })).toEqual({ quantity: 2, unit: null, checked: false })
  })
})

describe('formatQuantity', () => {
  it('hides the quantity when it is 1 without a unit', () => {
    expect(formatQuantity(1, null)).toBe('')
  })

  it('shows an integer quantity without a unit with a multiplication sign', () => {
    expect(formatQuantity(2, null)).toBe('2 ×')
  })

  it('shows a quantity with a unit', () => {
    expect(formatQuantity(500, 'g')).toBe('500 g')
  })

  it('formats a decimal quantity with a comma', () => {
    expect(formatQuantity(1.5, 'l')).toBe('1,5 l')
  })

  it('shows the pack unit as "Pck"', () => {
    expect(formatQuantity(3, 'pack')).toBe('3 Pck')
  })

  it('shows a quantity of 1 with a unit', () => {
    expect(formatQuantity(1, 'pack')).toBe('1 Pck')
  })
})
