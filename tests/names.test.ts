import { describe, expect, it } from 'vitest'
import { normalizeName, sameName } from '../shared/utils/names'

describe('normalizeName', () => {
  it('trims leading and trailing whitespace', () => {
    expect(normalizeName('  Äpfel  ')).toBe('Äpfel')
  })

  it('collapses inner whitespace', () => {
    expect(normalizeName('Obst   und  Gemüse')).toBe('Obst und Gemüse')
  })

  it('results in an empty string when the input is only whitespace', () => {
    expect(normalizeName('   ')).toBe('')
  })
})

describe('sameName', () => {
  it('treats differently cased names as the same', () => {
    expect(sameName('Kühlregal', 'kühlregal')).toBe(true)
  })

  it('treats umlaut casing as the same', () => {
    expect(sameName('Äpfel', 'äpfel')).toBe(true)
  })

  it('treats fully upper-cased umlaut names as the same', () => {
    expect(sameName('ÄPFEL', 'äpfel')).toBe(true)
  })

  it('keeps umlauts distinct from their base letters', () => {
    expect(sameName('Bar', 'Bär')).toBe(false)
  })

  it('ignores surrounding whitespace differences', () => {
    expect(sameName('  Milch', 'Milch  ')).toBe(true)
  })

  it('treats different names as different', () => {
    expect(sameName('Milch', 'Käse')).toBe(false)
  })
})
