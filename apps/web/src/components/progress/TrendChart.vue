<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { niceTicks, type ChartPoint } from '@/lib/chart'

/**
 * Gráfico de una sola serie. El valor elegido se lee arriba, donde el dedo no lo tapa; se cambia
 * tocando, arrastrando o con las flechas. Los mismos datos están en la tabla.
 */
const props = withDefaults(
  defineProps<{
    kind: 'line' | 'bar'
    /** Qué se mide, para lectores de pantalla y la tabla. */
    label: string
    points: ChartPoint[]
    format: (value: number) => string
    /** Nombre de la primera columna de la tabla. */
    xLabel?: string
    reference?: { value: number; label: string } | null
  }>(),
  { xLabel: 'Fecha', reference: null },
)

const W = 340
const H = 170
const TOP = 10
const BOTTOM = H - 22
const LEFT = 38
const id = useId()

const right = computed(() => W - (props.reference ? 52 : 12))
const ticks = computed(() => {
  const values = props.points.map((p) => p.value)
  if (props.reference) values.push(props.reference.value)
  // Las barras siempre arrancan de cero; una línea muestra mejor el cambio sin forzarlo.
  if (props.kind === 'bar') return niceTicks(0, Math.max(1, ...values)).filter(Number.isInteger)
  return niceTicks(Math.min(...values), Math.max(...values))
})
const y = (value: number) => {
  const min = ticks.value[0]!
  const max = ticks.value.at(-1)!
  return BOTTOM - ((value - min) / (max - min)) * (BOTTOM - TOP)
}

const slot = computed(() => (right.value - LEFT) / props.points.length)
const barWidth = computed(() => Math.min(24, slot.value - 4))
const xs = computed(() => {
  if (props.kind === 'bar') return props.points.map((_, i) => LEFT + slot.value * (i + 0.5))
  const first = props.points[0]?.x ?? 0
  const span = (props.points.at(-1)?.x ?? 0) - first
  const [from, to] = [LEFT + 8, right.value - 4]
  return props.points.map((p) =>
    span ? from + ((p.x - first) / span) * (to - from) : (from + to) / 2,
  )
})
const line = computed(() => props.points.map((p, i) => `${xs.value[i]},${y(p.value)}`).join(' '))
function bar(i: number) {
  const top = y(props.points[i]!.value)
  const w = barWidth.value
  const r = Math.min(4, w / 2, BOTTOM - top)
  const x = xs.value[i]! - w / 2
  return `M${x},${BOTTOM}V${top + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${BOTTOM}z`
}

/** Sin elegir nada, se muestra el último. */
const chosen = ref<number | null>(null)
const selected = computed(() =>
  Math.min(chosen.value ?? props.points.length - 1, props.points.length - 1),
)
const point = computed(() => props.points[selected.value])

function pick(event: PointerEvent) {
  if (event.type === 'pointermove' && event.pointerType !== 'mouse' && !event.buttons) return
  const box = (event.currentTarget as SVGElement).getBoundingClientRect()
  const x = ((event.clientX - box.left) / box.width) * W
  const distances = xs.value.map((v) => Math.abs(v - x))
  chosen.value = distances.indexOf(Math.min(...distances))
}
function onKey(event: KeyboardEvent) {
  const last = props.points.length - 1
  const moves: Record<string, number> = {
    ArrowLeft: selected.value - 1,
    ArrowDown: selected.value - 1,
    ArrowRight: selected.value + 1,
    ArrowUp: selected.value + 1,
    Home: 0,
    End: last,
  }
  const next = moves[event.key]
  if (next === undefined) return
  event.preventDefault()
  chosen.value = Math.min(last, Math.max(0, next))
}
</script>

<template>
  <div v-if="point">
    <p class="mb-2 flex flex-wrap items-baseline gap-x-2">
      <span class="text-xl font-bold">{{ format(point.value) }}</span>
      <span class="text-sm text-stone-600 dark:text-stone-400">
        {{ point.label }}<template v-if="point.detail"> · {{ point.detail }}</template>
      </span>
    </p>

    <svg
      :viewBox="`0 0 ${W} ${H}`"
      class="w-full touch-pan-y rounded-lg select-none"
      role="slider"
      tabindex="0"
      :aria-label="label"
      aria-valuemin="1"
      :aria-valuemax="points.length"
      :aria-valuenow="selected + 1"
      :aria-valuetext="`${point.label}: ${format(point.value)}`"
      :aria-describedby="reference ? `${id}-ref` : undefined"
      @pointerdown="pick"
      @pointermove="pick"
      @keydown="onKey"
    >
      <g class="fill-stone-600 text-[11px] dark:fill-stone-400">
        <template v-for="t in ticks" :key="t">
          <line
            :x1="LEFT"
            :x2="right"
            :y1="y(t)"
            :y2="y(t)"
            class="stroke-stone-200 dark:stroke-stone-800"
          />
          <text :x="LEFT - 6" :y="y(t) + 4" text-anchor="end">
            {{ t.toLocaleString('es-AR') }}
          </text>
        </template>
        <text v-if="points.length > 1" :x="LEFT" :y="H - 5">{{ points[0]!.tick }}</text>
        <text :x="right" :y="H - 5" text-anchor="end">{{ points.at(-1)!.tick }}</text>
      </g>

      <template v-if="kind === 'bar'">
        <template v-for="(p, i) in points" :key="p.x">
          <path
            v-if="p.value > 0"
            :d="bar(i)"
            :class="
              i === selected
                ? 'fill-brand-800 dark:fill-brand-300'
                : 'fill-brand-500 dark:fill-brand-500'
            "
          />
          <!-- Sin barra que resaltar, una marca muestra qué semana está elegida. -->
          <circle
            v-else-if="i === selected"
            :cx="xs[i]"
            :cy="BOTTOM - 5"
            r="3"
            class="fill-brand-800 dark:fill-brand-300"
          />
        </template>
      </template>
      <template v-else>
        <line
          :x1="xs[selected]"
          :x2="xs[selected]"
          :y1="TOP"
          :y2="BOTTOM"
          class="stroke-stone-400 dark:stroke-stone-600"
        />
        <polyline
          :points="line"
          fill="none"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
          class="stroke-brand-600 dark:stroke-brand-400"
        />
        <circle
          :cx="xs[selected]"
          :cy="y(point.value)"
          r="5"
          stroke-width="2"
          class="fill-brand-600 stroke-white dark:fill-brand-400 dark:stroke-stone-900"
        />
      </template>

      <template v-if="reference">
        <line
          :x1="LEFT"
          :x2="right"
          :y1="y(reference.value)"
          :y2="y(reference.value)"
          stroke-width="1.5"
          stroke-dasharray="6 4"
          class="stroke-stone-600 dark:stroke-stone-300"
        />
        <text
          :id="`${id}-ref`"
          :x="right + 5"
          :y="y(reference.value) + 4"
          class="fill-stone-700 text-[11px] font-medium dark:fill-stone-300"
        >
          {{ reference.label }}
        </text>
      </template>
    </svg>

    <details class="mt-1 text-sm">
      <summary
        class="flex min-h-12 cursor-pointer items-center font-medium text-brand-700 dark:text-brand-300"
      >
        Ver los datos
      </summary>
      <table class="w-full text-left">
        <caption class="sr-only">
          {{
            label
          }}
        </caption>
        <thead class="text-stone-600 dark:text-stone-400">
          <tr>
            <th scope="col" class="py-1 font-medium">{{ xLabel }}</th>
            <th scope="col" class="py-1 text-right font-medium">{{ label }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stone-100 dark:divide-stone-800">
          <tr v-for="p in [...points].reverse()" :key="p.x">
            <td class="py-2">{{ p.label }}</td>
            <td class="py-2 text-right tabular-nums">
              {{ format(p.value) }}
              <span v-if="p.detail" class="block text-stone-600 dark:text-stone-400">
                {{ p.detail }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>
