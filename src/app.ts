import { preloadCharacters } from './assets/characters.ts'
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

export interface AppContext {
  audio: AudioEngine
  save: SaveStore
  particles: Particles
  hand: Hand
  reducedMotion: () => boolean
  go: (route: Route) => void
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
  preloadCharacters()
  preloadScenes()

  let reduced = prefersReducedMotion()
  document.documentElement.classList.toggle('reduce-motion', reduced)
  const stopWatch = watchReducedMotion((value) => {
    reduced = value
    document.documentElement.classList.toggle('reduce-motion', value)
  })

  let cleanup = () => {}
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
    go: (route) => {
      cleanup()
      hand.hide()
      particles.clear()
      audio.cancelSpeech()
      document.querySelector('.settings-scrim')?.remove()
      root.querySelector('.screen')?.remove()
      const screen = document.createElement('div')
      screen.className = 'screen'
      root.insertBefore(screen, particles.canvas)
      if (route.name === 'title') cleanup = mountTitle(screen, ctx)
      else if (route.name === 'hub') cleanup = mountHub(screen, ctx)
      else cleanup = mountPlay(screen, ctx, route.animal)
    },
  }

  window.addEventListener('pointerdown', () => audio.unlock())
  installGuards()
  ctx.go({ name: 'title' })

  return () => {
    cleanup()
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
