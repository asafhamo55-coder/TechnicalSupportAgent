import { createMcpHandler } from 'mcp-handler'
import { isValidMcpKey } from '@/lib/mcp/auth'
import { createTools } from '@/lib/mcp/tools'
import { registerTools, SERVER_INFO, SERVER_INSTRUCTIONS } from '@/lib/mcp/server'
import { defaultDeps } from '@/lib/mcp/deps'
import { recordConnectorUse } from '@/lib/health/record'

export const maxDuration = 60

const mcp = createMcpHandler((server) => registerTools(server, createTools(defaultDeps()), recordConnectorUse), {
  serverInfo: SERVER_INFO,
  instructions: SERVER_INSTRUCTIONS,
})

async function handler(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!isValidMcpKey(key)) return new Response('Not found', { status: 404 })
  return mcp(request)
}

export { handler as GET, handler as POST, handler as DELETE }
