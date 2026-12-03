import { CHARACTER_SRC } from '../assets/characters.ts'
import { SCENE_SRC } from '../assets/scenes.ts'
import type { AppContext, Mounted } from '../app.ts'
import { warmRuntime } from '../fx/rive.ts'
import { atMost, decodeIn, saveData, warmImage, whenIdle } from '../ui/preload.ts'
import { warmHub } from './hub.ts'
import { iconPlay } from '../ui/icons.ts'
import { createSun } from '../ui/hold.ts'
import { idleWatch } from '../ui/hand.ts'

export function mountTitle(screen: HTMLElement, ctx: AppContext): Mounted {
  screen.classList.add('title')
  screen.dataset.screen = 'title'
  screen.style.setProperty('--scene', `url("${SCENE_SRC.elephant}")`)
  screen.innerHTML = `
    <div class="logo-wrap">
      <div class="cloud-badge">
        <svg class="leaves" viewBox="0 0 80 36" aria-hidden="true">
          <ellipse cx="28" cy="20" rx="16" ry="8" fill="#6ed36a" transform="rotate(-30 28 20)"/>
          <ellipse cx="52" cy="18" rx="16" ry="8" fill="#8ee08a" transform="rotate(28 52 18)"/>
        </svg>
        <div class="word" aria-hidden="true">
          <span class="ch" style="--c:#b15cff;--r:-3deg">t</span>
          <span class="ch" style="--c:#ff62a8;--r:2deg">i</span>
          <span class="ch" style="--c:#ffcf4a;--r:-1deg">n</span>
          <span class="ch" style="--c:#62c85a;--r:3deg">y</span>
          <span class="ch z" style="--c:#f0943a;--r:-2deg">Z<i class="mini-heart"></i></span>
          <span class="ch" style="--c:#d4884a;--r:2deg">o</span>
          <span class="ch" style="--c:#c46b32;--r:-2deg">o</span>
        </div>
      </div>
    </div>
    <div class="heroes">
      <img class="buddy" alt="" src="${CHARACTER_SRC.elephant}" style="animation-delay:0s"/>
      <img class="buddy" alt="" src="${CHARACTER_SRC.penguin}" style="animation-delay:.2s"/>
      <img class="buddy" alt="" src="${CHARACTER_SRC.lion}" style="animation-delay:.4s"/>
    </div>
    <div class="play-slot">
      <button type="button" class="play" aria-label="Play">${iconPlay}</button>
    </div>
  `
  const sun = createSun('Grown-up settings. Press and hold.', () => ctx.openSettings())
  screen.append(sun)
  const play = screen.querySelector<HTMLButtonElement>('.play')!
  play.addEventListener('click', () => {
    ctx.audio.unlock()
    ctx.audio.play('ui')
    const rect = play.getBoundingClientRect()
    ctx.particles.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#fff', 18)
    ctx.go({ name: 'hub' })
  })
  ctx.speak('welcome')
  const stopIdle = idleWatch(
    ctx.hand,
    () => play,
    () => ctx.speak('welcome'),
    5000,
  )
  // Shown in one go: the painting and the three animals decoded first.
  const ready = Promise.all([decodeIn(screen), warmImage(SCENE_SRC.elephant, 'high')])
  // While the child looks at the title: the animation engine (loaded once, early) and the zoo's
  // painting and animal stills, so Play opens a complete zoo.
  let gone = false
  void ready.then(() =>
    whenIdle(() => {
      if (gone) return
      warmRuntime()
      if (!saveData()) void atMost(warmHub(), 20000)
    }),
  )
  return {
    cleanup: () => {
      gone = true
      stopIdle()
    },
    ready,
  }
}
