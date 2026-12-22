import { after } from 'next/server'
import { createMcpHandler } from 'mcp-handler'
import { isValidMcpKey } from '@/lib/mcp/auth'
import { createTools } from '@/lib/mcp/tools'
import { registerTools, SERVER_INFO, SERVER_INSTRUCTIONS } from '@/lib/mcp/server'
import { defaultDeps } from '@/lib/mcp/deps'
import { recordConnectorUse } from '@/lib/health/record'

export const maxDuration = 60

/**
 * Records the call once the response is sent (after() keeps the function alive for it), so the heartbeat
 * write never delays a tool call. Outside a request scope after() throws: then it just runs in the background.
 */
function recordInBackground(tool: string): Promise<unknown> {
  try {
    after(() => recordConnectorUse(tool))
    return Promise.resolve()
  } catch {
    return recordConnectorUse(tool)
  }
}

const mcp = createMcpHandler((server) => registerTools(server, createTools(defaultDeps()), recordInBackground), {
  serverInfo: SERVER_INFO,
  instructions: SERVER_INSTRUCTIONS,
})

async function handler(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  // Only calls with the right key reach the tools, so only those count as "Claude used the connector".
  if (!isValidMcpKey(key)) return new Response('Not found', { status: 404 })
  return mcp(request)
}

export { handler as GET, handler as POST, handler as DELETE }
