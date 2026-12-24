<script setup lang="ts">
import { Heart } from 'lucide-vue-next'
import { ref } from 'vue'
import { useCatalogStore } from '@/stores/catalog'

const props = defineProps<{ exerciseId: string; name: string; favorite: boolean }>()
const catalog = useCatalogStore()
const failed = ref(false)

async function toggle() {
  failed.value = false
  try {
    await catalog.toggleFavorite(props.exerciseId, !props.favorite)
  } catch {
    failed.value = true
  }
}
</script>

<template>
  <button
    type="button"
    class="flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-stone-100 dark:hover:bg-stone-800"
    :aria-pressed="favorite"
    :aria-label="favorite ? `Quitar ${name} de favoritos` : `Agregar ${name} a favoritos`"
    :title="failed ? 'No pudimos guardar el favorito' : undefined"
    @click.prevent.stop="toggle"
  >
    <Heart
      class="size-6 transition-transform active:scale-90"
      :class="favorite ? 'fill-red-500 text-red-500' : failed ? 'text-red-400' : 'text-stone-400'"
      aria-hidden="true"
    />
  </button>
</template>
