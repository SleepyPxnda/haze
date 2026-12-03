import { describe, expect, it } from 'vitest'
import { validateAccountCredentials } from '../shared/utils/credentials'

describe('validateAccountCredentials', () => {
  it('rejects an empty name', () => {
    expect(validateAccountCredentials('', 'a-long-enough-password').valid).toBe(false)
  })

  it('rejects a whitespace-only name', () => {
    expect(validateAccountCredentials('   ', 'a-long-enough-password').valid).toBe(false)
  })

  it('rejects a missing password', () => {
    expect(validateAccountCredentials('haze', undefined).valid).toBe(false)
  })

  it('rejects a password under 10 characters', () => {
    expect(validateAccountCredentials('haze', 'short123').valid).toBe(false)
  })

  it('accepts a trimmed name and a password of at least 10 characters', () => {
    const result = validateAccountCredentials('  haze  ', '0123456789')
    expect(result.valid).toBe(true)
    expect(result.name).toBe('haze')
  })
})
