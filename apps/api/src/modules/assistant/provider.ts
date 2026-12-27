import { SseParser } from '@pf/shared'

/** Interfaz mínima con el modelo. Cambiar de proveedor es escribir otra implementación. */
export interface ToolCall {
  id: string
  name: string
  /** JSON sin validar, como lo escribió el modelo. */
  arguments: string
}
export type ModelMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; toolCallId: string; name: string; content: string }
export interface ToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
}
export type ModelEvent = { type: 'text'; text: string } | { type: 'tool'; call: ToolCall }
export interface AiProvider {
  stream(messages: ModelMessage[], tools: ToolDefinition[]): AsyncIterable<ModelEvent>
}

/** Se terminó la cuota diaria gratuita de la cuenta. */
export class AiQuotaError extends Error {}

const MAX_TOKENS = 1500

/** Formatos de respuesta de Workers AI: el de OpenAI (`choices`) y el propio (`response`). */
interface Chunk {
  response?: string | null
  tool_calls?: RawToolCall[] | null
  choices?: { delta?: RawMessage; message?: RawMessage }[]
}
interface RawMessage {
  content?: string | null
  tool_calls?: RawToolCall[] | null
}
interface RawToolCall {
  index?: number
  id?: string
  name?: string
  arguments?: unknown
  function?: { name?: string; arguments?: unknown }
}

/** Junta el texto y las llamadas a tools, que llegan repartidas en varios pedazos. */
export class ChunkReader {
  private calls = new Map<number, ToolCall>()

  read(chunk: Chunk): string {
    const choice = chunk.choices?.[0]
    const message: RawMessage = choice?.delta ??
      choice?.message ?? { content: chunk.response, tool_calls: chunk.tool_calls }
    for (const [i, raw] of (message.tool_calls ?? []).entries()) {
      const index = raw.index ?? i
      const call = this.calls.get(index) ?? { id: '', name: '', arguments: '' }
      const args = raw.function?.arguments ?? raw.arguments ?? ''
      call.id ||= raw.id ?? ''
      call.name ||= raw.function?.name ?? raw.name ?? ''
      call.arguments += typeof args === 'string' ? args : JSON.stringify(args)
      this.calls.set(index, call)
    }
    return typeof message.content === 'string' ? message.content : ''
  }

  toolCalls(): ToolCall[] {
    return [...this.calls.values()]
      .filter((c) => c.name)
      .map((c) => ({ ...c, id: c.id || `call_${crypto.randomUUID().slice(0, 8)}` }))
  }
}

function toWire(message: ModelMessage) {
  if (message.role === 'tool') {
    const { toolCallId, name, content } = message
    return { role: 'tool', tool_call_id: toolCallId, name, content }
  }
  if (message.role !== 'assistant' || !message.toolCalls?.length) {
    return { role: message.role, content: message.content }
  }
  return {
    role: 'assistant',
    content: message.content,
    tool_calls: message.toolCalls.map((c) => ({
      id: c.id,
      type: 'function',
      function: { name: c.name, arguments: c.arguments },
    })),
  }
}

export function workersAi(ai: Ai, model: string): AiProvider {
  // Los tipos de Workers AI van detrás del catálogo de modelos: el nombre es configurable.
  const run = ai.run.bind(ai) as unknown as (model: string, input: unknown) => Promise<unknown>
  return {
    async *stream(messages, tools) {
      let output: unknown
      try {
        output = await run(model, {
          messages: messages.map(toWire),
          ...(tools.length ? { tools: tools.map((t) => ({ type: 'function', function: t })) } : {}),
          max_tokens: MAX_TOKENS,
          temperature: 0.3,
          stream: true,
        })
      } catch (e) {
        // Código 3036: https://developers.cloudflare.com/workers-ai/platform/errors/
        const text = e instanceof Error ? e.message : String(e)
        if (/3036|daily free allocation/i.test(text)) throw new AiQuotaError(text)
        throw e
      }

      const reader = new ChunkReader()
      if (output instanceof ReadableStream) {
        const parser = new SseParser()
        const decoder = new TextDecoder()
        for await (const bytes of output as ReadableStream<Uint8Array>) {
          for (const data of parser.push(decoder.decode(bytes, { stream: true }))) {
            if (data === '[DONE]') continue
            const text = reader.read(JSON.parse(data) as Chunk)
            if (text) yield { type: 'text', text }
          }
        }
      } else {
        const text = reader.read(output as Chunk)
        if (text) yield { type: 'text', text }
      }
      for (const call of reader.toolCalls()) yield { type: 'tool', call }
    },
  }
}
