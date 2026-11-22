import '@fontsource/fredoka/700.css'
import './styles/global.css'
import { boot } from './app.ts'

const root = document.querySelector<HTMLElement>('#app')
// Draft route. The live game boots on every other visit.
if (root && location.hash.startsWith('#proto/balloon-v2')) {
  void import('./proto/balloon-v2.ts').then(({ mountBalloonV2 }) => mountBalloonV2(root))
} else if (root) {
  boot(root)
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* Offline install is optional if the browser refuses the worker. */
    })
  })
}
