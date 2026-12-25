import { mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isAppleMobile } from '@/lib/install'
import InstallCard from './InstallCard.vue'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Safari'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari'
const ANDROID = 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome Mobile Safari'

function setup(userAgent: string, standalone = false) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  vi.stubGlobal('matchMedia', () => ({ matches: standalone }))
  return mount(InstallCard, { global: { stubs: { RouterLink: RouterLinkStub } } })
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('InstallCard', () => {
  it('aparece en iPhone y, al cerrarla, no vuelve', async () => {
    const card = setup(IPHONE)
    expect(card.findComponent(RouterLinkStub).props('to')).toBe('/instalar')
    await card.find('button').trigger('click')
    expect(card.find('button').exists()).toBe(false)
    expect(setup(IPHONE).find('button').exists()).toBe(false)
  })

  it('no aparece si ya está instalada ni en Android', () => {
    expect(setup(IPHONE, true).find('button').exists()).toBe(false)
    expect(setup(ANDROID).find('button').exists()).toBe(false)
  })

  it('distingue un iPad de una Mac', () => {
    expect(isAppleMobile({ userAgent: MAC, maxTouchPoints: 5 })).toBe(true)
    expect(isAppleMobile({ userAgent: MAC, maxTouchPoints: 0 })).toBe(false)
  })
})
