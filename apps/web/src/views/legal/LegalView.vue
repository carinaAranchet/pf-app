<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import SubPageHeader from '@/components/SubPageHeader.vue'
import { PRIVACY, TERMS, TERMS_DATE } from '@/lib/legal'

const route = useRoute()
const doc = computed(() => (route.name === 'privacy' ? PRIVACY : TERMS))
</script>

<template>
  <SubPageHeader :title="doc.title" :subtitle="doc.intro" />
  <div class="flex flex-col gap-6 px-5 pb-10">
    <p class="text-sm text-stone-600 dark:text-stone-400">Vigente desde el {{ TERMS_DATE }}.</p>
    <section v-for="s in doc.sections" :key="s.title">
      <h2 class="mb-1 text-lg font-semibold">{{ s.title }}</h2>
      <p v-for="t in s.text" :key="t" class="mb-2 text-stone-700 dark:text-stone-300">{{ t }}</p>
      <ul v-if="s.list" class="list-disc space-y-1 pl-5 text-stone-700 dark:text-stone-300">
        <li v-for="t in s.list" :key="t">{{ t }}</li>
      </ul>
    </section>
    <RouterLink
      :to="route.name === 'privacy' ? '/terminos' : '/privacidad'"
      replace
      class="flex min-h-12 items-center font-medium text-brand-700 dark:text-brand-300"
    >
      {{ route.name === 'privacy' ? 'Ver los términos de uso' : 'Ver la política de privacidad' }}
    </RouterLink>
  </div>
</template>
