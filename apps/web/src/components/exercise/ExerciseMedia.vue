<script setup lang="ts">
import { Dumbbell, Pause, Play } from 'lucide-vue-next'
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{ mediaKey: string | null; name: string; compact?: boolean }>(),
  { compact: false },
)

/** Ilustración con la posición inicial a la izquierda y la final a la derecha. */
const isSteps = computed(() => !!props.mediaKey?.includes('.pasos.'))
const isVideo = computed(() => !!src.value && /\.(mp4|webm)$/i.test(src.value))
const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Animación en loop: se puede pausar y en las listas se ve su cuadro fijo. */
const isAnimation = computed(() => !!props.mediaKey?.includes('.anim.'))
const playing = ref(!reducedMotion)
/** Los archivos están en public/media (ver su LEEME.md). */
const src = computed(() => {
  if (!props.mediaKey) return null
  const still = isAnimation.value && (props.compact || !playing.value)
  return `/media/${still ? props.mediaKey.replace('.anim.', '.quieta.') : props.mediaKey}`
})
</script>

<template>
  <div
    class="relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 to-stone-100 dark:from-brand-950 dark:to-stone-900"
    :class="compact ? 'size-16 shrink-0 rounded-xl' : 'aspect-video w-full rounded-2xl'"
  >
    <!-- RF-011: demostración en loop, sin audio. Con "reducir movimiento" no arranca sola. -->
    <video
      v-if="isVideo && !compact"
      :src="src!"
      :autoplay="!reducedMotion"
      :controls="reducedMotion"
      loop
      muted
      playsinline
      preload="metadata"
      class="size-full object-cover"
      :aria-label="`Demostración: ${name}`"
    />
    <img
      v-else-if="src && !isVideo"
      :src="src"
      :alt="compact ? '' : isSteps ? `Posición inicial y final: ${name}` : `Demostración: ${name}`"
      loading="lazy"
      class="size-full"
      :class="
        compact
          ? isSteps
            ? 'object-cover object-right'
            : 'object-cover'
          : 'bg-white object-contain'
      "
    />
    <div v-else class="flex flex-col items-center gap-1 text-brand-600/70 dark:text-brand-300/70">
      <Dumbbell :class="compact ? 'size-7' : 'size-12'" aria-hidden="true" />
      <span v-if="!compact" class="text-sm font-medium">Imagen próximamente</span>
    </div>
    <button
      v-if="isAnimation && !compact"
      type="button"
      class="absolute right-2 bottom-2 flex size-12 items-center justify-center rounded-full bg-stone-900/70 text-white"
      :aria-label="playing ? 'Pausar la animación' : 'Reproducir la animación'"
      @click="playing = !playing"
    >
      <component :is="playing ? Pause : Play" class="size-5" aria-hidden="true" />
    </button>
  </div>
</template>
