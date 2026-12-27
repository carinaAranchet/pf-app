<script setup lang="ts">
import { computed } from 'vue'
import { parseRichText } from '@/lib/rich-text'

const props = defineProps<{ text: string }>()
const blocks = computed(() => parseRichText(props.text))
</script>

<template>
  <div class="flex flex-col gap-3 wrap-anywhere">
    <template v-for="(block, i) in blocks" :key="i">
      <p v-if="block.type === 'paragraph'">
        <template v-for="(line, j) in block.lines" :key="j">
          <br v-if="j" />
          <component :is="p.bold ? 'strong' : 'span'" v-for="(p, k) in line" :key="k">{{
            p.text
          }}</component>
        </template>
      </p>
      <component
        :is="block.ordered ? 'ol' : 'ul'"
        v-else
        class="flex flex-col gap-1 pl-5"
        :class="block.ordered ? 'list-decimal' : 'list-disc'"
      >
        <li v-for="(item, j) in block.items" :key="j">
          <component :is="p.bold ? 'strong' : 'span'" v-for="(p, k) in item" :key="k">{{
            p.text
          }}</component>
        </li>
      </component>
    </template>
  </div>
</template>
