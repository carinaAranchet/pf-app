import type { ChatEvent } from '@pf/shared'
import type { AiProvider, ModelMessage, ToolCall, ToolDefinition } from './provider'

/** Vueltas al modelo por mensaje. En la última no hay tools: tiene que responder. */
const MAX_ROUNDS = 5

/** Error que el modelo puede corregir: se le devuelve como resultado de la tool. */
export class ToolError extends Error {}

export interface Tool extends ToolDefinition {
  /** Lo que ve el usuario mientras se ejecuta. */
  status: string
  run(args: Record<string, unknown>): Promise<unknown>
}

/** Conversa con el modelo y ejecuta las tools que pide. Devuelve el texto final. */
export async function* runAgent(
  provider: AiProvider,
  messages: ModelMessage[],
  tools: Tool[],
): AsyncGenerator<ChatEvent, string> {
  const definitions = tools.map(({ name, description, parameters }) => ({
    name,
    description,
    parameters,
  }))
  for (let round = 1; ; round++) {
    const last = round === MAX_ROUNDS
    const toolCalls: ToolCall[] = []
    let text = ''
    for await (const event of provider.stream(messages, last ? [] : definitions)) {
      if (event.type === 'tool') toolCalls.push(event.call)
      else {
        text += event.text
        yield { type: 'delta', text: event.text }
      }
    }
    if (toolCalls.length === 0 || last) return text.trim()

    if (text) yield { type: 'reset' }
    messages.push({ role: 'assistant', content: text, toolCalls })
    for (const call of toolCalls) {
      const tool = tools.find((t) => t.name === call.name)
      if (tool) yield { type: 'status', text: tool.status }
      messages.push({
        role: 'tool',
        toolCallId: call.id,
        name: call.name,
        content: JSON.stringify(await execute(tool, call)),
      })
    }
  }
}

async function execute(tool: Tool | undefined, call: ToolCall): Promise<unknown> {
  if (!tool) return { error: `No existe la función ${call.name}.` }
  let args: unknown
  try {
    args = JSON.parse(call.arguments || '{}')
  } catch {
    return { error: 'Los argumentos no son JSON válido.' }
  }
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    return { error: 'Los argumentos tienen que ser un objeto.' }
  }
  try {
    return await tool.run(args as Record<string, unknown>)
  } catch (e) {
    if (e instanceof ToolError) return { error: e.message }
    throw e
  }
}
