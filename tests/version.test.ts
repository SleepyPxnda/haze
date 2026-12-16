import { describe, expect, it } from 'vitest'
import { formatUpdateMessage } from '../shared/utils/version'

describe('formatUpdateMessage', () => {
  it('falls back to the plain text when the latest version is unknown', () => {
    expect(formatUpdateMessage({ version: '0.1.0', commit: 'abc1234' }, null)).toBe(
      'haze wurde aktualisiert. Deine Liste und wartende Änderungen bleiben erhalten.',
    )
  })

  it('falls back to the plain text when the latest version matches the running one', () => {
    expect(formatUpdateMessage({ version: '0.1.0', commit: 'abc1234' }, { version: '0.1.0', commit: 'abc1234' })).toBe(
      'haze wurde aktualisiert. Deine Liste und wartende Änderungen bleiben erhalten.',
    )
  })

  it('shows version numbers when they differ', () => {
    expect(formatUpdateMessage({ version: '0.1.0', commit: 'abc1234' }, { version: '0.2.0', commit: 'def5678' })).toBe(
      'Neue Version verfügbar: 0.2.0 – du nutzt 0.1.0.',
    )
  })

  it('shows commits in brackets when the version numbers are equal', () => {
    expect(formatUpdateMessage({ version: '0.1.0', commit: 'abc1234' }, { version: '0.1.0', commit: 'def5678' })).toBe(
      'Neue Version verfügbar: 0.1.0 (def5678) – du nutzt 0.1.0 (abc1234).',
    )
  })
})
