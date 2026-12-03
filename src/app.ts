import { preloadScenes } from './assets/scenes.ts'
import { AudioEngine } from './audio/engine.ts'
import type { LineId } from './audio/lines.ts'
import { prefersReducedMotion, watchReducedMotion } from './core/motion.ts'
import type { AnimalId } from './core/types.ts'
import { Particles } from './fx/particles.ts'
import { browserStorage, SaveStore } from './progress/save.ts'
import { mountHub } from './scenes/hub.ts'
import { mountPlay } from './scenes/play.ts'
import { mountTitle } from './scenes/title.ts'
import { Hand } from './ui/hand.ts'
import { openSettings } from './ui/settings.ts'

export type Route = { name: 'title' } | { name: 'hub' } | { name: 'play'; animal: AnimalId }

/**
 * A mounted screen. `ready` resolves when everything it shows first is decoded and drawn; until then it
 * stays hidden and the previous screen stays up, so a screen never appears half-drawn.
 */
export interface Mounted {
  cleanup: () => void
  ready?: Promise<unknown>
}
/** The soft fade between screens (ms), and how long a switch may take before the loader shows. */
const FADE_MS = 100
const LOADER_AFTER_MS = 1000
/** Never wait longer than this for a screen: a very slow network still gets it, with the loader meanwhile. */
const READY_CAP_MS = 60000

export interface AppContext {
  audio: AudioEngine
  save: SaveStore
  particles: Particles
  hand: Hand
  reducedMotion: () => boolean
  /** Switch screens. `hold`: the screen on show stays at least this long (ms), e.g. for a tap reaction. */
  go: (route: Route, options?: { hold?: number }) => void
  openSettings: () => void
  speak: (line: LineId) => void
}

export function boot(root: HTMLElement) {
  const audio = new AudioEngine()
  const save = new SaveStore(browserStorage())
  audio.setSfxVolume(save.data.sfx)
  audio.setMusicVolume(save.data.music)
  audio.voiceOn = save.data.voice

  const particles = new Particles()
  const hand = new Hand()
  root.replaceChildren(particles.canvas, hand.el)
  preloadScenes()

  let reduced = prefersReducedMotion()
  document.documentElement.classList.toggle('reduce-motion', reduced)
  const stopWatch = watchReducedMotion((value) => {
    reduced = value
    document.documentElement.classList.toggle('reduce-motion', value)
  })

  /** Screens mounted but not shown yet (dropped if the child moves on first). */
  const pending: Array<() => void> = []
  /** The screen on show and how to stop it. A screen's cleanup runs when it leaves the page. */
  let current: { el: HTMLElement; cleanup: () => void } | null = null
  let switchId = 0
  let loader: HTMLElement | null = null
  const showLoader = (on: boolean) => {
    if (on && !loader) {
      loader = document.createElement('div')
      loader.className = 'soft-loader'
      loader.setAttribute('aria-hidden', 'true')
      loader.innerHTML = '<i></i><i></i><i></i>'
      root.insertBefore(loader, particles.canvas)
    } else if (!on && loader) {
      loader.remove()
      loader = null
    }
  }
  const ctx: AppContext = {
    audio,
    save,
    particles,
    hand,
    reducedMotion: () => reduced,
    speak: (line) => audio.speak(line),
    openSettings: () => {
      audio.unlock()
      openSettings(audio, save)
    },
    go: (route, options) => {
      const id = ++switchId
      const since = performance.now()
      audio.cancelSpeech()
      document.querySelector('.settings-scrim')?.remove()
      // The screen on show stays up (inert, still drawn) until the next one is ready. A screen that was
      // still preparing when the child moved on is dropped at once.
      const old = current
      for (const el of Array.from(root.querySelectorAll<HTMLElement>('.screen'))) if (el !== old?.el) el.remove()
      for (const stop of pending.splice(0)) stop()
      old?.el.classList.add('leaving')
      const screen = document.createElement('div')
      screen.className = 'screen preparing'
      root.insertBefore(screen, particles.canvas)
      const mounted: Mounted =
        route.name === 'title' ? mountTitle(screen, ctx) : route.name === 'hub' ? mountHub(screen, ctx) : mountPlay(screen, ctx, route.animal)
      pending.push(mounted.cleanup)
      const slow = window.setTimeout(() => {
        if (id === switchId) showLoader(true)
      }, LOADER_AFTER_MS)
      const reveal = () => {
        window.clearTimeout(slow)
        if (id !== switchId) return
        showLoader(false)
        pending.splice(pending.indexOf(mounted.cleanup), 1)
        current = { el: screen, cleanup: mounted.cleanup }
        // The old screen goes before the fade starts: nothing of it (animals, path, layers) is ever drawn
        // with the next one. The hint hand and the tap's sparkles go with it.
        hand.hide()
        particles.clear()
        if (old) {
          old.el.remove()
          old.cleanup()
        }
        screen.classList.remove('preparing')
        if (!reduced) {
          screen.classList.add('entering')
          window.setTimeout(() => screen.classList.remove('entering'), FADE_MS + 30)
        }
      }
      // The tap reaction (options.hold) runs on the old screen while the next one prepares, not before it.
      const held = new Promise((done) => window.setTimeout(done, Math.max(0, (options?.hold ?? 0) - (performance.now() - since))))
      const ready = mounted.ready ? Promise.race([mounted.ready.catch(() => undefined), new Promise((done) => window.setTimeout(done, READY_CAP_MS))]) : Promise.resolve()
      void Promise.all([ready, held]).then(reveal)
    },
  }

  window.addEventListener('pointerdown', () => audio.unlock())
  installGuards()
  ctx.go({ name: 'title' })

  return () => {
    current?.cleanup()
    for (const stop of pending.splice(0)) stop()
    stopWatch()
  }
}

function installGuards() {
  document.addEventListener(
    'touchmove',
    (event) => {
      const target = event.target
      // The level map scrolls by touch drag; everything else stays still.
      if (target instanceof Element && target.closest('input, .settings-card, .level-map')) return
      event.preventDefault()
    },
    { passive: false },
  )
  document.addEventListener('contextmenu', (event) => event.preventDefault())
  document.addEventListener('selectstart', (event) => {
    const target = event.target
    if (target instanceof Element && target.closest('input')) return
    event.preventDefault()
  })
}
