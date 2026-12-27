import { createHash, timingSafeEqual } from 'node:crypto'
import { bearerToken, validateMcpToken } from '#shared/utils/mcpToken'

export type McpAccess = 'disabled' | 'denied' | 'granted'

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest()
}

export function checkMcpAccess(configuredToken: string | undefined, authorizationHeader: string | undefined): McpAccess {
  const { state, token } = validateMcpToken(configuredToken)
  if (state !== 'valid') return 'disabled'

  const presentedToken = bearerToken(authorizationHeader)
  if (presentedToken === null) return 'denied'
  return timingSafeEqual(digest(presentedToken), digest(token)) ? 'granted' : 'denied'
}
