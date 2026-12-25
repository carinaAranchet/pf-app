import Sortable from 'sortablejs'
import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * Drag & drop táctil sobre una lista de Vue, arrastrando desde `[data-drag-handle]`.
 * Sortable mueve el DOM por su cuenta: al soltar se devuelve el nodo a su lugar y se avisa el
 * cambio, para que sea Vue quien reordene.
 */
export function useSortable(
  el: Ref<HTMLElement | null>,
  onMove: (from: number, to: number) => void,
) {
  let sortable: Sortable | null = null
  let nextSibling: Node | null = null

  onMounted(() => {
    if (!el.value) return
    sortable = Sortable.create(el.value, {
      handle: '[data-drag-handle]',
      animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150,
      ghostClass: 'opacity-40',
      // Mismo comportamiento con mouse y táctil, sin el arrastre nativo del navegador.
      forceFallback: true,
      fallbackOnBody: true,
      onChoose: (e) => {
        nextSibling = e.item.nextSibling
      },
      onEnd: (e) => {
        e.from.insertBefore(e.item, nextSibling)
        if (e.oldIndex === undefined || e.newIndex === undefined || e.oldIndex === e.newIndex)
          return
        onMove(e.oldIndex, e.newIndex)
      },
    })
  })
  onBeforeUnmount(() => sortable?.destroy())
}
