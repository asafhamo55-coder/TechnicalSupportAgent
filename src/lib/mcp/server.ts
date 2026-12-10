import type { ToolDef } from './tools'

export const SERVER_INFO = { name: 'priority-support-agent', version: '0.1.0' }

export const SERVER_INSTRUCTIONS = `Priority Support Agent: a knowledge base and case store for troubleshooting Priority ERP support tickets.
Workflow for a ticket:
1. If the user gives a case id, call get_case. Otherwise call create_case with the technical problem text (never customer names, emails or phones).
2. Call get_instructions with the user's language (he or en) and follow it exactly.
3. Call search_knowledge several times (the symptom, each exact error string, the module/form names) and find_similar_cases.
4. Call save_diagnosis with the structured diagnosis and every itemId you retrieved. If it returns a validation error, fix and resubmit.
5. Reply in chat with a short summary and the case link. For follow-ups, search again and save an updated diagnosis when the picture changes.
6. When the user says it is solved (or not), call close_case.`

type Registrar = {
  registerTool(
    name: string,
    config: { title: string; description: string; inputSchema: ToolDef['inputSchema'] },
    handler: (args: unknown) => Promise<unknown>,
  ): unknown
}

export function registerTools(server: Registrar, tools: ToolDef[]): void {
  for (const t of tools) {
    server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.inputSchema }, (args) => t.handler(args))
  }
}
