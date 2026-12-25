/** iPhone, o iPad (que se presenta como Mac, pero con pantalla táctil). */
export function isAppleMobile(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator) {
  return (
    /iPhone|iPad|iPod/.test(nav.userAgent) ||
    (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)
  )
}

/** La app se abrió desde su ícono y no desde el navegador. */
export function isInstalled() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

const DISMISSED_KEY = 'install-dismissed'

export const shouldSuggestInstall = () =>
  isAppleMobile() && !isInstalled() && !localStorage.getItem(DISMISSED_KEY)

export const dismissInstall = () => localStorage.setItem(DISMISSED_KEY, '1')
