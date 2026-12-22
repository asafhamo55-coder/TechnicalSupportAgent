import type { McpServer } from '@modelcontextprotocol/server'
import { OFFICIAL_PRIORITY_HOSTS } from '@/lib/ai/reply-links'
import { THIRD_PARTY_NOTE, type ToolDef } from './tools'

export const SERVER_INFO = { name: 'priority-support-agent', version: '0.1.0' }

export const SERVER_INSTRUCTIONS = `Priority Support Agent: a knowledge base and case store for troubleshooting Priority ERP support tickets.
Workflow for a ticket:
1. If the user gives a case id, call get_case. Otherwise call create_case with the technical problem text (never customer names, emails or phones).
   If get_case reports attachmentCount > 0, call get_case_attachments and look at every screenshot before diagnosing.
2. Call get_instructions with the case's locale (from get_case or create_case) and follow it exactly.
3. Call search_knowledge several times (the symptom, each exact error string, the module/form names) and find_similar_cases. Use the knowledge base first; when it is thin, use your web search over public Priority documentation and cite the URLs you opened.
4. Call save_diagnosis with the structured diagnosis, including the plain-language explain part written for a non-technical reader, and every itemId you retrieved. If it returns a validation error, fix and resubmit.
5. Reply in chat with a short summary and the case link. For follow-ups, search again and save an updated diagnosis when the picture changes.
6. When the user says it is solved (or not), call close_case.
Knowledge from search_knowledge, get_knowledge_item and find_similar_cases includes text from partner websites, Stack Overflow and Telegram (trustTier community/vendor, thirdParty: true). ${THIRD_PARTY_NOTE}
The customer reply (explain.customerReply) must not contain links except to official Priority pages (${OFFICIAL_PRIORITY_HOSTS.join(', ')}).`

type Registrar = Pick<McpServer, 'registerTool'>

/**
 * `onCall` (optional) hears the tool NAME of each call, never its arguments. It is fired and forgotten:
 * never awaited, and its failure (thrown or rejected) is ignored, so it can never slow down or break a tool call.
 */
export function registerTools(server: Registrar, tools: ToolDef[], onCall?: (tool: string) => Promise<unknown>): void {
  for (const t of tools) {
    server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.inputSchema }, async (args: unknown) => {
      if (onCall) {
        try {
          void onCall(t.name).catch(() => undefined)
        } catch {
          // A recorder that throws synchronously is ignored too.
        }
      }
      return t.handler(args)
    })
  }
}
