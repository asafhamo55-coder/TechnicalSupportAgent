import { createAdminClient, ownerUserId } from '@/lib/supabase/admin'
import { createHeartbeat, type HeartbeatRow } from './heartbeat'

/** SERVER ONLY. Writes with the service-role key as OWNER_USER_ID. */
async function writeHeartbeat(row: HeartbeatRow): Promise<void> {
  const { error } = await createAdminClient()
    .from('health_heartbeats')
    .upsert({ owner_id: ownerUserId(), kind: row.kind, last_at: row.at, detail: row.detail }, { onConflict: 'owner_id,kind' })
  if (error) throw new Error(error.message)
}

/** Connector tool calls: at most one write a minute per server instance. */
const connectorBeat = createHeartbeat(writeHeartbeat, { intervalMs: 60_000 })
export const recordConnectorUse = (tool: string) => connectorBeat('connector', tool)

/** Keep-alive: runs once a day, so no real throttling is needed; the window only guards against bursts. */
const keepaliveBeat = createHeartbeat(writeHeartbeat, { intervalMs: 60_000 })
export const recordKeepalive = () => keepaliveBeat('keepalive')
