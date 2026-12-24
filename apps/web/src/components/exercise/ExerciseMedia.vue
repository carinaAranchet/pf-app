<script setup lang="ts">
import { Dumbbell } from 'lucide-vue-next'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{ mediaKey: string | null; name: string; compact?: boolean }>(),
  { compact: false },
)

const base = import.meta.env.VITE_MEDIA_BASE_URL?.replace(/\/$/, '')
const src = computed(() => (base && props.mediaKey ? `${base}/${props.mediaKey}` : null))
const isVideo = computed(() => !!src.value && /\.(mp4|webm)$/i.test(src.value))
const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
      :alt="compact ? '' : `Demostración: ${name}`"
      loading="lazy"
      class="size-full object-cover"
    />
    <div v-else class="flex flex-col items-center gap-1 text-brand-600/70 dark:text-brand-300/70">
      <Dumbbell :class="compact ? 'size-7' : 'size-12'" aria-hidden="true" />
      <span v-if="!compact" class="text-sm font-medium">Video próximamente</span>
    </div>
  </div>
</template>
