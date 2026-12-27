import { createMcpHandler } from '@modelcontextprotocol/server'

const handler = createMcpHandler(
  () => createShoppingMcpServer(useRuntimeConfig().public.appVersion),
  { onerror: error => console.error('[haze] MCP-Anfrage fehlgeschlagen', error) },
)

export default defineEventHandler(async (event) => {
  const access = checkMcpAccess(process.env.HAZE_MCP_TOKEN, getHeader(event, 'authorization'))

  if (access === 'disabled') {
    throw createError({ statusCode: 404, statusMessage: 'Nicht gefunden.' })
  }
  if (access === 'denied') {
    setResponseHeader(event, 'WWW-Authenticate', 'Bearer')
    throw createError({ statusCode: 401, statusMessage: 'Schlüssel fehlt oder ist falsch.' })
  }

  return await handler.fetch(toWebRequest(event))
})
