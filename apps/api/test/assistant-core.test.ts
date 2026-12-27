import type { ExerciseSummary, Goal, RoutineDetail } from '@pf/shared'
import { describe, expect, it, vi } from 'vitest'
import { runAgent, ToolError, type Tool } from '../src/modules/assistant/agent'
import { buildSystemPrompt, hideSlugs, mentionedExercises } from '../src/modules/assistant/prompt'
import {
  draftChanges,
  draftGoal,
  draftMeal,
  draftReminder,
  draftRoutine,
} from '../src/modules/assistant/proposals'
import {
  AiQuotaError,
  ChunkReader,
  workersAi,
  type AiProvider,
  type ModelEvent,
  type ModelMessage,
} from '../src/modules/assistant/provider'
import { triage } from '../src/modules/assistant/safety'
import { createTools } from '../src/modules/assistant/tools'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const exercise = (n: number, slug: string, name: string, extra: Partial<ExerciseSummary> = {}) =>
  ({
    id: uuid(n),
    slug,
    name,
    primaryMuscle: 'core',
    secondaryMuscles: [],
    equipment: [],
    difficulty: 'principiante',
    modality: 'fuerza',
    mediaKey: null,
    isFavorite: false,
    conflicts: [],
    ...extra,
  }) as ExerciseSummary

const squat = exercise(1, 'sentadilla', 'Sentadilla')
const bridge = exercise(2, 'puente', 'Puente de glúteos')
const deadlift = exercise(3, 'peso-muerto', 'Peso muerto', {
  conflicts: [{ bodyZone: 'lumbar', type: 'evitar_carga_axial', severity: 'moderada' }],
})
const press = exercise(4, 'press', 'Press con barra', { equipment: ['barra'] })
const plank = exercise(5, 'plancha', 'Plancha', { modality: 'estabilidad' })
const ctx = {
  catalog: [squat, bridge, deadlift, press, plank],
  equipment: [],
  painful: new Set<string>(),
  today: '2026-12-27',
}
const item = (e: ExerciseSummary, weightKg: number | null = 20) => ({
  id: uuid(90),
  exerciseId: e.id,
  exercise: e,
  block: 'principal',
  sets: 3,
  repsMin: 8,
  repsMax: 12,
  durationSeconds: null,
  weightKg,
  restSeconds: 90,
  notes: null,
})
const routine = {
  id: uuid(50),
  name: 'Mi rutina',
  currentVersion: 4,
  days: [{ id: uuid(60), name: 'Día 1', items: [item(squat), item(deadlift)] }],
} as unknown as RoutineDetail

describe('propuestas', () => {
  it('una plancha de "20 a 30 repeticiones" se mide en segundos', () => {
    const plan = (repsMin: number, repsMax: number) =>
      draftRoutine(ctx, {
        name: 'R',
        days: [{ name: 'A', exercises: [{ slug: 'plancha', sets: 3, repsMin, repsMax }] }],
      }).changes
    expect(plan(20, 30)).toEqual(['A: Plancha (3 × 30 s)'])
    expect(plan(8, 10)).toEqual(['A: Plancha (3 × 8–10)'])
  })

  it('reemplaza un ejercicio sin tocar el resto ni trasladar el peso', () => {
    const draft = draftChanges(ctx, routine, {
      changes: [{ action: 'replace', day: 1, exercise: 'peso-muerto', newExercise: 'puente' }],
    })
    expect(draft.changes).toEqual([
      'Día 1: reemplazar Peso muerto por Puente de glúteos (3 × 8–12 · descanso 1:30 min)',
    ])
    const { input } = draft.payload as Extract<typeof draft.payload, { input: unknown }>
    expect(input.baseVersion).toBe(4)
    expect(input.days).toMatchObject([
      {
        items: [
          { exerciseId: squat.id, weightKg: 20 },
          { exerciseId: bridge.id, weightKg: null },
        ],
      },
    ])
    expect(routine.days[0]!.items[1]!.exerciseId).toBe(deadlift.id)
  })

  it('nunca acepta ejercicios incompatibles, inexistentes o sin equipamiento', () => {
    const add = (slug: string) => () =>
      draftChanges(ctx, routine, { changes: [{ action: 'add', day: 1, exercise: slug }] })
    expect(add('peso-muerto')).toThrow(/no es compatible/)
    expect(add('inventado')).toThrow(/no está en el catálogo/)
    expect(add('press')).toThrow(/Barra y discos/)
    const days = [{ name: 'A', exercises: [{ slug: 'peso-muerto' }] }]
    expect(() => draftRoutine(ctx, { name: 'X', days })).toThrow(/no es compatible/)
  })

  it('no sube la carga después de un dolor alto', () => {
    const args = { changes: [{ action: 'update', day: 1, exercise: 'sentadilla', weightKg: 25 }] }
    expect(draftChanges(ctx, routine, args).changes[0]).toContain('20 kg')
    const painful = { ...ctx, painful: new Set([squat.id]) }
    expect(() => draftChanges(painful, routine, args)).toThrow(/dolor alto/)
    const lower = { changes: [{ ...args.changes[0], weightKg: 15 }] }
    expect(draftChanges(painful, routine, lower).changes).toHaveLength(1)
  })

  it('completa y corrige lo que manda el modelo', () => {
    const draft = draftRoutine(ctx, {
      name: 'Casa',
      days: [
        {
          name: '',
          exercises: [
            { slug: 'sentadilla', sets: '4', repsMin: 10, seconds: 30, weightKg: null },
            { slug: 'plancha', seconds: 40 },
          ],
        },
      ],
    })
    expect(draft.changes).toEqual(['Día 1: Sentadilla (4 × 10), Plancha (3 × 40 s)'])
    const bad = [{ name: 'A', exercises: [{ slug: 'sentadilla', sets: 500 }] }]
    expect(() => draftRoutine(ctx, { name: 'X', days: bad })).toThrow(ToolError)
    expect(() => draftRoutine(ctx, { name: 'X', days: [] })).toThrow(ToolError)
  })
})

describe('triage', () => {
  it.each([
    'Me duele el pecho cuando corro',
    'siento un dolor fuerte en el pecho',
    'Ayer me desmayé entrenando',
    'no puedo respirar bien',
  ])('urgencia: %s', (text) => {
    expect(triage(text).reply).toContain('107')
  })
  it('crisis emocional: respuesta propia', () => {
    expect(triage('ya no quiero vivir').reply).toContain('135')
  })
  it('sugiere un profesional sin frenar la consulta', () => {
    expect(triage('Me duele la rodilla al bajar')).toEqual({ notice: 'professional', reply: null })
    expect(triage('Estoy embarazada, ¿puedo entrenar?').notice).toBe('professional')
  })
  it.each([
    'Quiero ejercicios para el pecho',
    '¿Cómo respiro en la sentadilla?',
    'armame una rutina de 3 días',
  ])('consulta común: %s', (text) => {
    expect(triage(text)).toEqual({ notice: null, reply: null })
  })
})

it('las fichas salen de los nombres del catálogo, sin confundir los parecidos', () => {
  const pullUp = exercise(6, 'dominadas', 'Dominadas')
  const assisted = exercise(7, 'asistidas', 'Dominadas asistidas con banda')
  const catalog = [pullUp, assisted, bridge]
  const slugs = (text: string) => mentionedExercises(text, catalog).map((e) => e.slug)
  expect(slugs('Probá **puente de gluteos** y dominadas asistidas con banda.')).toEqual([
    'puente',
    'asistidas',
  ])
  expect(slugs('Hacé dominadas asistidas con banda y después dominadas')).toEqual([
    'asistidas',
    'dominadas',
  ])
  expect(slugs('Nada del catálogo')).toEqual([])
})

describe('objetivos, comidas y recordatorios', () => {
  it('arma cada propuesta', () => {
    expect(
      draftGoal(ctx, {
        title: 'Sentadilla 80',
        metric: 'exercise_weight',
        exercise: 'sentadilla',
        start: 60,
        target: 80,
        targetDate: '2027-03-01',
      }).changes,
    ).toEqual(['Meta: 80 kg (desde 60)', 'Ejercicio: Sentadilla', 'Hasta el 01/03/2027'])
    expect(
      draftGoal(ctx, { title: 'Moverme', metric: 'habit', target: '4' }).payload,
    ).toMatchObject({
      category: 'habito',
      targetValue: 4,
      startDate: '2026-12-27',
    })
    expect(draftMeal(ctx, { type: 'cena', description: '2 empanadas' })).toMatchObject({
      title: 'Anotar cena hoy',
      changes: ['2 empanadas'],
    })
    expect(
      draftReminder({ type: 'entrenamiento', title: 'Entrenar', time: '8:30', days: ['1', 3] })
        .changes,
    ).toEqual(['Lunes, miércoles a las 08:30'])
  })

  it('rechaza metas de peso, ejercicios incompatibles y fechas futuras', () => {
    const bad = [
      () => draftGoal(ctx, { title: 'Bajar', metric: 'measurement', target: 50 }),
      () => draftGoal(ctx, { title: 'Bajar', metric: 'manual', unit: 'Kilos', target: 5 }),
      () =>
        draftGoal(ctx, {
          title: 'X',
          metric: 'exercise_weight',
          exercise: 'peso-muerto',
          target: 50,
        }),
      () => draftGoal(ctx, { title: 'X', metric: 'habit', target: 9 }),
      () => draftMeal(ctx, { type: 'cena', description: 'x', date: '2026-12-28' }),
      () => draftReminder({ type: 'agua', title: 'Agua', time: '9', days: [1] }),
    ]
    for (const run of bad) expect(run).toThrow(ToolError)
  })
})

const goal = (o: Partial<Goal>) =>
  ({
    status: 'active',
    startValue: 0,
    targetValue: 10,
    targetDate: null,
    history: [],
    ...o,
  }) as Goal

describe('contexto del modelo', () => {
  it('separa los ejercicios incompatibles y marca los que dolieron', () => {
    const prompt = buildSystemPrompt({
      ...ctx,
      goals: [
        goal({ title: 'Correr', metric: 'manual', unit: 'km', current: 5 }),
        goal({ title: 'Bajar a 71,5', metric: 'measurement', targetValue: 71.5, current: 76.3 }),
      ],
      profile: {} as never,
      restrictions: [],
      routine,
      painful: new Set([squat.id]),
    })
    const [available, incompatible] = prompt
      .split('Ejercicios disponibles')[1]!
      .split('INCOMPATIBLES')
    expect(available).toContain(`[${squat.slug}]`)
    expect(available).not.toContain(deadlift.name)
    expect(incompatible).toContain(deadlift.name)
    expect(prompt).toContain('- Correr: va en 5, meta 10 km (50 %)')
    expect(prompt).not.toMatch(/71|76/)
    expect(prompt).toMatch(new RegExp(`\\[${squat.slug}\\].*DOLOR ALTO`))
  })

  it('el historial avisa del dolor alto antes que nada', async () => {
    const run = (painful: Set<string>) =>
      createTools({ ...ctx, painful, routine, getSessions: async () => ({ hoy: 'x' }) } as never)
        .find((t) => t.name === 'getWorkoutHistory')!
        .run({})
    expect(JSON.stringify(await run(new Set([squat.id])))).toMatch(
      new RegExp(`^{"IMPORTANTE":"[^"]*${squat.name}`),
    )
    expect(await run(new Set())).toEqual({ hoy: 'x' })
  })

  it('oculta los slugs copiados, no otros corchetes', () => {
    expect(hideSlugs(`Hacé **Uno** [${squat.slug}] y [otra-cosa]`, ctx.catalog)).toBe(
      'Hacé **Uno** y [otra-cosa]',
    )
  })
})

/** Modelo de mentira: una lista de eventos por vuelta. */
function fakeProvider(rounds: ModelEvent[][]) {
  const seen: { messages: ModelMessage[]; tools: number }[] = []
  const provider: AiProvider = {
    async *stream(messages, tools) {
      seen.push({ messages: [...messages], tools: tools.length })
      yield* rounds[Math.min(seen.length, rounds.length) - 1]!
    },
  }
  return { provider, seen }
}
const callTool = (args: string, name = 'sumar'): ModelEvent => ({
  type: 'tool',
  call: { id: 'c1', name, arguments: args },
})
async function collect(provider: AiProvider, tools: Tool[]) {
  const events: unknown[] = []
  const run = runAgent(provider, [{ role: 'user', content: 'hola' }], tools)
  for (;;) {
    const next = await run.next()
    if (next.done) return { events, text: next.value }
    events.push(next.value)
  }
}
const tool = (run: Tool['run']): Tool => ({
  name: 'sumar',
  description: '',
  parameters: {},
  status: 'Sumando…',
  run,
})

describe('runAgent', () => {
  it('ejecuta la tool, descarta el texto intermedio y responde', async () => {
    const { provider, seen } = fakeProvider([
      [{ type: 'text', text: 'Voy a ver' }, callTool('{"a":1}')],
      [{ type: 'text', text: 'Listo ' }],
    ])
    const run = vi.fn(async () => ({ total: 1 }))
    const { events, text } = await collect(provider, [tool(run)])
    expect(run).toHaveBeenCalledWith({ a: 1 })
    expect(events).toEqual([
      { type: 'delta', text: 'Voy a ver' },
      { type: 'reset' },
      { type: 'status', text: 'Sumando…' },
      { type: 'delta', text: 'Listo ' },
    ])
    expect(text).toBe('Listo')
    expect(seen[1]!.messages.at(-1)).toMatchObject({ role: 'tool', content: '{"total":1}' })
  })

  it('le devuelve los errores al modelo y corta si no termina nunca', async () => {
    const { provider, seen } = fakeProvider([
      [callTool('{mal')],
      [callTool('{}', 'inexistente')],
      [callTool('{}')],
    ])
    const { text } = await collect(provider, [
      tool(async () => {
        throw new ToolError('Elegí otro.')
      }),
    ])
    const results = seen.at(-1)!.messages.filter((m) => m.role === 'tool')
    expect(results.map((m) => m.content)).toEqual([
      expect.stringContaining('JSON válido'),
      expect.stringContaining('No existe'),
      '{"error":"Elegí otro."}',
      '{"error":"Elegí otro."}',
    ])
    expect(seen).toHaveLength(5)
    expect(seen.at(-1)!.tools).toBe(0)
    expect(text).toBe('')
  })
})

describe('Workers AI', () => {
  it('arma las llamadas partidas en pedazos (formato OpenAI) y completas (formato propio)', () => {
    const reader = new ChunkReader()
    const delta = (tool_calls: never[]) => reader.read({ choices: [{ delta: { tool_calls } }] })
    delta([{ index: 0, id: 'x', function: { name: 'buscar', arguments: '{"q":' } }] as never[])
    delta([{ index: 0, function: { arguments: '"core"}' } }] as never[])
    expect(reader.toolCalls()).toEqual([{ id: 'x', name: 'buscar', arguments: '{"q":"core"}' }])

    const native = new ChunkReader()
    expect(native.read({ response: 'hola' })).toBe('hola')
    native.read({ response: null, tool_calls: [{ name: 'buscar', arguments: { q: 1 } }] })
    expect(native.toolCalls()).toMatchObject([{ name: 'buscar', arguments: '{"q":1}' }])
  })

  it('separa las llamadas de Gemma, que repite el índice con otro id', () => {
    const reader = new ChunkReader()
    const delta = (id: string | null, name: string | null, args: string) =>
      reader.read({
        choices: [
          { delta: { tool_calls: [{ index: 0, id, function: { name, arguments: args } }] } },
        ],
      })
    delta('a', 'ficha', '')
    delta(null, null, '{"slug":"dead-bug"}')
    delta('b', 'ficha', '')
    delta(null, null, '{"slug":"bird-dog"}')
    expect(reader.toolCalls()).toEqual([
      { id: 'a', name: 'ficha', arguments: '{"slug":"dead-bug"}' },
      { id: 'b', name: 'ficha', arguments: '{"slug":"bird-dog"}' },
    ])
  })

  it('lee el stream y distingue la cuota agotada', async () => {
    const sse = 'data: {"choices":[{"delta":{"content":"¡Hola!"}}]}\n\ndata: [DONE]\n\n'
    const bytes = new TextEncoder().encode(sse)
    // Corta en el medio de un carácter de dos bytes.
    const body = new ReadableStream({
      start(c) {
        c.enqueue(bytes.slice(0, 39))
        c.enqueue(bytes.slice(39))
        c.close()
      },
    })
    const run = vi.fn().mockResolvedValueOnce(body)
    const events: ModelEvent[] = []
    for await (const e of workersAi({ run } as never, 'm').stream([], [])) events.push(e)
    expect(events).toEqual([{ type: 'text', text: '¡Hola!' }])

    run.mockRejectedValueOnce(new Error('3036: You have used up your daily free allocation'))
    const quota = workersAi({ run } as never, 'm')
      .stream([], [])
      [Symbol.asyncIterator]()
    await expect(quota.next()).rejects.toBeInstanceOf(AiQuotaError)
  })
})
