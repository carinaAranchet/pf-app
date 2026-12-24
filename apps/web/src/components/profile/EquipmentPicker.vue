<script setup lang="ts">
import { EQUIPMENT, EQUIPMENT_LABELS, type Equipment } from '@pf/shared'
import { Building2, House, PersonStanding } from 'lucide-vue-next'
import ChoiceCard from '@/components/ChoiceCard.vue'

const model = defineModel<Equipment[]>({ required: true })

const presets: { label: string; icon: typeof House; items: Equipment[] }[] = [
  { label: 'Nada', icon: PersonStanding, items: [] },
  { label: 'En casa', icon: House, items: ['mancuernas', 'banda', 'colchoneta'] },
  { label: 'Gimnasio', icon: Building2, items: [...EQUIPMENT] },
]

function toggle(item: Equipment) {
  model.value = model.value.includes(item)
    ? model.value.filter((e) => e !== item)
    : [...model.value, item]
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <div>
      <p class="mb-2 text-sm font-medium text-stone-600 dark:text-stone-400">Atajos</p>
      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="p in presets"
          :key="p.label"
          type="button"
          class="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-stone-200 bg-white text-sm font-medium hover:border-brand-500 dark:border-stone-800 dark:bg-stone-900"
          @click="model = [...p.items]"
        >
          <component
            :is="p.icon"
            class="size-5 text-brand-600 dark:text-brand-400"
            aria-hidden="true"
          />
          {{ p.label }}
        </button>
      </div>
    </div>

    <div role="group" aria-label="Equipamiento disponible" class="flex flex-col gap-2">
      <ChoiceCard
        v-for="item in EQUIPMENT"
        :key="item"
        multiple
        :label="EQUIPMENT_LABELS[item]"
        :selected="model.includes(item)"
        @select="toggle(item)"
      />
    </div>

    <p class="text-sm text-stone-600 dark:text-stone-400">
      Si no marcás nada, te vamos a sugerir ejercicios con el peso del cuerpo.
    </p>
  </div>
</template>
