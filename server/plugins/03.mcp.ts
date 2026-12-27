import { MIN_MCP_TOKEN_LENGTH, validateMcpToken } from '#shared/utils/mcpToken'

export default defineNitroPlugin(() => {
  const { state } = validateMcpToken(process.env.HAZE_MCP_TOKEN)

  if (state === 'tooShort') {
    console.error(`[haze] HAZE_MCP_TOKEN ist kürzer als ${MIN_MCP_TOKEN_LENGTH} Zeichen – der MCP-Server bleibt aus.`)
  }
  if (state === 'valid') {
    console.info('[haze] MCP-Server aktiv unter /mcp')
  }
})
