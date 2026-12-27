import { describe, expect, it } from 'vitest'
import { checkMcpAccess } from '../server/utils/mcpAccess'
import { validateMcpToken } from '../shared/utils/mcpToken'

const token = 'a'.repeat(32)

describe('validateMcpToken', () => {
  it('tells a missing token from one that is too short', () => {
    expect(validateMcpToken(undefined).state).toBe('missing')
    expect(validateMcpToken('   ').state).toBe('missing')
    expect(validateMcpToken('a'.repeat(31)).state).toBe('tooShort')
    expect(validateMcpToken(` ${token} `)).toEqual({ state: 'valid', token })
  })
})

describe('checkMcpAccess', () => {
  it('is disabled without a usable token, whatever the request sends', () => {
    expect(checkMcpAccess(undefined, `Bearer ${token}`)).toBe('disabled')
    expect(checkMcpAccess('', 'Bearer ')).toBe('disabled')
    expect(checkMcpAccess('short', 'Bearer short')).toBe('disabled')
  })

  it('denies a missing, malformed or wrong token', () => {
    expect(checkMcpAccess(token, undefined)).toBe('denied')
    expect(checkMcpAccess(token, token)).toBe('denied')
    expect(checkMcpAccess(token, `Basic ${token}`)).toBe('denied')
    expect(checkMcpAccess(token, `Bearer ${token}a`)).toBe('denied')
    expect(checkMcpAccess(token, `Bearer ${'b'.repeat(32)}`)).toBe('denied')
  })

  it('grants the right token', () => {
    expect(checkMcpAccess(token, `Bearer ${token}`)).toBe('granted')
    expect(checkMcpAccess(token, `bearer ${token}`)).toBe('granted')
  })

  it('accepts a passphrase with spaces', () => {
    const passphrase = 'correct horse battery staple and more words'
    expect(checkMcpAccess(passphrase, `Bearer ${passphrase}`)).toBe('granted')
    expect(checkMcpAccess(passphrase, 'Bearer correct')).toBe('denied')
  })
})
