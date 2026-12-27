<script setup lang="ts">
import { Eye, EyeOff } from 'lucide-vue-next'
import { computed, ref, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    type?: 'text' | 'email' | 'password' | 'date' | 'time'
    autocomplete?: string
    hint?: string
    error?: string
    required?: boolean
    minlength?: number
    maxlength?: number
    inputmode?: 'text' | 'numeric' | 'decimal'
    suffix?: string
    placeholder?: string
    /** Límites de una fecha. */
    min?: string
    max?: string
  }>(),
  {
    type: 'text',
    autocomplete: 'off',
    hint: '',
    error: '',
    required: false,
    minlength: undefined,
    maxlength: undefined,
    inputmode: 'text',
    suffix: '',
    placeholder: '',
    min: undefined,
    max: undefined,
  },
)

const model = defineModel<string>({ required: true })
const id = useId()
const reveal = ref(false)
const inputType = computed(() => (props.type === 'password' && reveal.value ? 'text' : props.type))
const describedBy = computed(() =>
  props.error ? `${id}-error` : props.hint ? `${id}-hint` : undefined,
)
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-sm font-medium text-stone-700 dark:text-stone-300">{{
      label
    }}</label>
    <div class="relative">
      <input
        :id="id"
        v-model="model"
        :type="inputType"
        :autocomplete="autocomplete"
        :required="required"
        :minlength="minlength"
        :maxlength="maxlength"
        :inputmode="inputmode"
        :min="min"
        :max="max"
        :placeholder="placeholder"
        :aria-invalid="!!error"
        :aria-describedby="describedBy"
        class="min-h-12 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none aria-[invalid=true]:border-red-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        :class="type === 'password' || suffix ? 'pr-12' : ''"
      />
      <span
        v-if="suffix"
        class="pointer-events-none absolute inset-y-0 right-0 flex w-12 items-center justify-center text-stone-500 dark:text-stone-400"
        aria-hidden="true"
        >{{ suffix }}</span
      >
      <button
        v-if="type === 'password'"
        type="button"
        class="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-stone-500 dark:text-stone-400"
        :aria-label="reveal ? 'Ocultar contraseña' : 'Mostrar contraseña'"
        @click="reveal = !reveal"
      >
        <component :is="reveal ? EyeOff : Eye" class="size-5" aria-hidden="true" />
      </button>
    </div>
    <p v-if="error" :id="`${id}-error`" class="text-sm text-red-600 dark:text-red-400" role="alert">
      {{ error }}
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-sm text-stone-500 dark:text-stone-400">
      {{ hint }}
    </p>
  </div>
</template>
