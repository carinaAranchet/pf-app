<script setup lang="ts">
import {
  BODY_ZONE_LABELS,
  BODY_ZONES,
  RESTRICTION_SEVERITIES,
  RESTRICTION_SEVERITY_LABELS,
  RESTRICTION_SOURCE_LABELS,
  RESTRICTION_SOURCES,
  RESTRICTION_TYPE_LABELS,
  RESTRICTION_TYPES,
  type BodyZone,
  type RestrictionSeverity,
  type RestrictionSource,
  type RestrictionType,
} from '@pf/shared'
import { Plus, ShieldCheck, Trash2 } from 'lucide-vue-next'
import { ref } from 'vue'
import AlertBox from '@/components/AlertBox.vue'
import BaseButton from '@/components/BaseButton.vue'
import ChipButton from '@/components/ChipButton.vue'
import ChoiceCard from '@/components/ChoiceCard.vue'
import { ApiError } from '@/lib/api'
import { useCatalogStore } from '@/stores/catalog'
import { useProfileStore } from '@/stores/profile'

const store = useProfileStore()
const catalog = useCatalogStore()

const accepted = ref(false)
const busy = ref(false)
const error = ref('')
const adding = ref(false)

const zone = ref<BodyZone | null>(null)
const type = ref<RestrictionType | null>(null)
const severity = ref<RestrictionSeverity>('moderada')
const source = ref<RestrictionSource>('autodeclarada')
const notes = ref('')

async function run(action: () => Promise<unknown>) {
  error.value = ''
  busy.value = true
  try {
    await action()
    catalog.invalidate()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Algo salió mal. Probá de nuevo.'
  } finally {
    busy.value = false
  }
}

function resetForm() {
  zone.value = null
  type.value = null
  severity.value = 'moderada'
  source.value = 'autodeclarada'
  notes.value = ''
  adding.value = false
}

async function save() {
  if (!zone.value || !type.value) {
    error.value = 'Elegí la zona y el tipo de restricción.'
    return
  }
  await run(async () => {
    await store.addRestriction({
      bodyZone: zone.value!,
      type: type.value!,
      severity: severity.value,
      source: source.value,
      notes: notes.value.trim() || null,
    })
    resetForm()
  })
}

function remove(id: string) {
  if (window.confirm('¿Borrar esta restricción?')) void run(() => store.removeRestriction(id))
}

function revoke() {
  if (
    window.confirm(
      'Vamos a borrar todas tus lesiones, restricciones y el dolor que anotaste al entrenar. ¿Querés continuar?',
    )
  ) {
    void run(() => store.revokeHealthConsent())
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- Consentimiento: requisito para guardar datos de salud -->
    <template v-if="!store.hasHealthConsent">
      <div class="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
        <div class="mb-3 flex items-center gap-2 text-brand-700 dark:text-brand-300">
          <ShieldCheck class="size-6" aria-hidden="true" />
          <h3 class="font-semibold">Tus datos de salud son tuyos</h3>
        </div>
        <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-stone-700 dark:text-stone-300">
          <li>Los usamos solo para adaptar los ejercicios y avisarte si algo no es compatible.</li>
          <li>No los compartimos con nadie.</li>
          <li>Podés borrarlos cuando quieras.</li>
        </ul>
        <label class="flex min-h-11 cursor-pointer items-start gap-3">
          <input v-model="accepted" type="checkbox" class="mt-1 size-5 shrink-0 accent-brand-600" />
          <span class="text-sm">
            Acepto que la app guarde mis lesiones y restricciones con este fin.
          </span>
        </label>
        <BaseButton
          class="mt-4"
          block
          :loading="busy"
          :disabled="!accepted"
          @click="run(() => store.giveHealthConsent())"
        >
          Continuar
        </BaseButton>
      </div>
    </template>

    <template v-else>
      <ul v-if="store.restrictions.length" class="flex flex-col gap-2">
        <li
          v-for="r in store.restrictions"
          :key="r.id"
          class="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-sm dark:bg-stone-900"
        >
          <div class="flex-1">
            <p class="font-semibold">{{ BODY_ZONE_LABELS[r.bodyZone] }}</p>
            <p class="text-sm text-stone-700 dark:text-stone-300">
              {{ RESTRICTION_TYPE_LABELS[r.type] }}
            </p>
            <p class="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {{ RESTRICTION_SEVERITY_LABELS[r.severity].label }} ·
              {{ r.source === 'profesional' ? 'Indicada por un profesional' : 'Autodeclarada' }}
            </p>
            <p v-if="r.notes" class="mt-1 text-sm text-stone-600 italic dark:text-stone-400">
              {{ r.notes }}
            </p>
          </div>
          <button
            type="button"
            class="flex size-11 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
            :aria-label="`Borrar restricción de ${BODY_ZONE_LABELS[r.bodyZone]}`"
            :disabled="busy"
            @click="remove(r.id)"
          >
            <Trash2 class="size-5" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <p v-else-if="!adding" class="text-stone-600 dark:text-stone-400">
        No cargaste ninguna lesión ni restricción.
      </p>

      <!-- Formulario para agregar -->
      <div
        v-if="adding"
        class="flex flex-col gap-5 rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900"
      >
        <fieldset>
          <legend class="mb-2 font-semibold">¿Qué zona?</legend>
          <div role="radiogroup" class="flex flex-wrap gap-2">
            <ChipButton v-for="z in BODY_ZONES" :key="z" :selected="zone === z" @click="zone = z">
              {{ BODY_ZONE_LABELS[z] }}
            </ChipButton>
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-2 font-semibold">¿Qué tenés que evitar?</legend>
          <div role="radiogroup" class="flex flex-col gap-2">
            <ChoiceCard
              v-for="t in RESTRICTION_TYPES"
              :key="t"
              :label="RESTRICTION_TYPE_LABELS[t]"
              :selected="type === t"
              @select="type = t"
            />
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-2 font-semibold">¿Qué tan importante es?</legend>
          <div role="radiogroup" class="grid grid-cols-3 gap-2">
            <ChipButton
              v-for="s in RESTRICTION_SEVERITIES"
              :key="s"
              :selected="severity === s"
              @click="severity = s"
            >
              {{ RESTRICTION_SEVERITY_LABELS[s].label }}
            </ChipButton>
          </div>
          <p class="mt-2 text-sm text-stone-600 dark:text-stone-400">
            {{ RESTRICTION_SEVERITY_LABELS[severity].hint }}
          </p>
        </fieldset>

        <fieldset>
          <legend class="mb-2 font-semibold">¿De dónde viene?</legend>
          <div role="radiogroup" class="flex flex-col gap-2">
            <ChoiceCard
              v-for="s in RESTRICTION_SOURCES"
              :key="s"
              :label="RESTRICTION_SOURCE_LABELS[s]"
              :selected="source === s"
              @select="source = s"
            />
          </div>
        </fieldset>

        <label class="flex flex-col gap-1.5">
          <span class="font-semibold"
            >Notas <span class="font-normal text-stone-500">(opcional)</span></span
          >
          <textarea
            v-model="notes"
            rows="2"
            maxlength="500"
            placeholder="Ej.: hernia de disco L5, me indicaron evitar cargar peso"
            class="rounded-xl border border-stone-300 bg-white px-4 py-3 text-base focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-stone-700 dark:bg-stone-900"
          />
        </label>

        <div class="grid grid-cols-2 gap-2">
          <BaseButton variant="secondary" @click="resetForm">Cancelar</BaseButton>
          <BaseButton :loading="busy" @click="save">Guardar</BaseButton>
        </div>
      </div>

      <BaseButton v-else variant="secondary" block @click="adding = true">
        <Plus class="size-5" aria-hidden="true" /> Agregar lesión o restricción
      </BaseButton>

      <AlertBox tone="info">
        La app te avisa cuando un ejercicio puede no ser compatible, pero no reemplaza la evaluación
        de un profesional de la salud.
      </AlertBox>

      <button
        type="button"
        class="self-center py-2 text-sm text-stone-500 underline hover:text-red-600 dark:text-stone-400"
        :disabled="busy"
        @click="revoke"
      >
        Retirar consentimiento y borrar mis datos de salud
      </button>
    </template>

    <p
      v-if="error"
      class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
</template>
