import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import BottomNav from './BottomNav.vue'

describe('BottomNav', () => {
  it('muestra las 5 secciones y marca la activa', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ['/', '/entrenar', '/asistente', '/progreso', '/perfil'].map((path) => ({
        path,
        component: { template: '<div />' },
      })),
    })
    router.push('/entrenar')
    await router.isReady()

    const wrapper = mount(BottomNav, { global: { plugins: [router] } })
    const links = wrapper.findAll('a')
    expect(links.map((l) => l.text())).toEqual(['Inicio', 'Entrenar', 'IA', 'Progreso', 'Perfil'])
    expect(wrapper.find('a[aria-current="page"]').text()).toBe('Entrenar')
  })
})
