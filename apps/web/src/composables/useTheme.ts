import { ref, watch } from 'vue'

export type Theme = 'system' | 'light' | 'dark'

const theme = ref<Theme>((localStorage.getItem('theme') as Theme | null) ?? 'system')
const media = window.matchMedia('(prefers-color-scheme: dark)')

function apply() {
  const dark = theme.value === 'dark' || (theme.value === 'system' && media.matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#0f1513' : '#0b7a5f')
}

watch(theme, (t) => {
  localStorage.setItem('theme', t)
  apply()
})
media.addEventListener('change', apply)

export function useTheme() {
  return { theme }
}
