export const MIN_MCP_TOKEN_LENGTH = 32

export type McpTokenState = 'missing' | 'tooShort' | 'valid'

export interface McpTokenValidation {
  state: McpTokenState
  token: string
}

export function validateMcpToken(value: string | undefined): McpTokenValidation {
  const token = value?.trim() ?? ''
  if (token === '') return { state: 'missing', token }
  if (token.length < MIN_MCP_TOKEN_LENGTH) return { state: 'tooShort', token }
  return { state: 'valid', token }
}

export function bearerToken(authorizationHeader: string | undefined): string | null {
  return authorizationHeader?.match(/^Bearer +(\S.*)$/i)?.[1] ?? null
}
