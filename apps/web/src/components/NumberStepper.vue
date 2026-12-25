<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'
import { useId } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    min: number
    max: number
    step?: number
    /** Texto de ayuda debajo del control (por ejemplo, "1:30 min"). */
    hint?: string
    /** Permite dejarlo vacío (null). */
    optional?: boolean
    decimals?: boolean
  }>(),
  { step: 1, hint: '', optional: false, decimals: false },
)
const model = defineModel<number | null>({ required: true })
const id = useId()

const clamp = (n: number) => Math.min(props.max, Math.max(props.min, n))

function change(delta: number) {
  model.value = clamp((model.value ?? 0) + delta)
}

function parse(raw: string): number | null {
  const text = raw.trim().replace(',', '.')
  if (text === '') return props.optional ? null : model.value
  const parsed = Number(text)
  if (!Number.isFinite(parsed)) return model.value
  return clamp(props.decimals ? Math.round(parsed * 100) / 100 : Math.round(parsed))
}

const format = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  const value = parse(input.value)
  model.value = value
  // Si lo escrito no era válido, vuelve a mostrar el valor que quedó.
  input.value = format(value)
}

const buttonClass =
  'flex size-12 shrink-0 items-center justify-center rounded-xl bg-stone-200 transition-colors hover:bg-stone-300 disabled:opacity-40 dark:bg-stone-800 dark:hover:bg-stone-700'
</script>

<template>
  <div>
    <label :for="id" class="mb-1.5 block text-sm font-medium text-stone-700 dark:text-stone-300">
      {{ label }}
    </label>
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        :class="buttonClass"
        :disabled="(model ?? 0) <= min"
        :aria-label="`Bajar ${label.toLowerCase()}`"
        @click="change(-step)"
      >
        <Minus class="size-5" aria-hidden="true" />
      </button>
      <input
        :id="id"
        :value="format(model)"
        :inputmode="decimals ? 'decimal' : 'numeric'"
        :placeholder="optional ? '—' : ''"
        autocomplete="off"
        class="min-h-12 w-full min-w-0 rounded-xl border border-stone-300 bg-white text-center text-lg font-semibold focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
        @change="onChange"
        @focus="($event.target as HTMLInputElement).select()"
      />
      <button
        type="button"
        :class="buttonClass"
        :disabled="(model ?? 0) >= max"
        :aria-label="`Subir ${label.toLowerCase()}`"
        @click="change(step)"
      >
        <Plus class="size-5" aria-hidden="true" />
      </button>
    </div>
    <p v-if="hint" class="mt-1 text-center text-xs text-stone-500 dark:text-stone-400">
      {{ hint }}
    </p>
  </div>
</template>
