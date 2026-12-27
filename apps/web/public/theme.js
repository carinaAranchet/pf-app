// Aplica el tema antes de pintar, para evitar el parpadeo claro/oscuro. Va en un archivo aparte
// porque la política de seguridad (public/_headers) no permite scripts dentro del HTML.
;(function () {
  var t = localStorage.getItem('theme') || 'system'
  var dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
})()
