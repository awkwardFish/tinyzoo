import '@fontsource/fredoka/700.css'
import './styles/global.css'
import { boot } from './app.ts'

const root = document.querySelector<HTMLElement>('#app')
if (root) boot(root)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* Offline install is optional if the browser refuses the worker. */
    })
  })
}
