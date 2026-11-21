import { SCENE_SRC } from '../assets/scenes.ts'
import { CHARACTER_SRC } from '../assets/characters.ts'
import type { AppContext } from '../app.ts'
import { ANIMALS, type AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import { idleWatch } from '../ui/hand.ts'
import { createSun } from '../ui/hold.ts'
import { iconBook, iconStar } from '../ui/icons.ts'
import { attachPan } from './pan.ts'

/** Centers of the painted enclosures, as percentages of the hub artwork. */
const SPOTS: Record<AnimalId, [number, number]> = {
  turtle: [74, 18],
  hippo: [26, 22],
  panda: [71, 33],
  giraffe: [31, 38],
  monkey: [68, 51],
  lion: [28, 55],
  penguin: [66, 69],
  elephant: [31, 84],
}

const ART_RATIO = 720 / 1280

export function mountHub(screen: HTMLElement, ctx: AppContext): () => void {
  screen.classList.add('hub-screen')
  screen.dataset.screen = 'hub'
  screen.innerHTML = `
    <div class="viewport">
      <div class="map-extend" style="background-image:url('${SCENE_SRC.hub}')"></div>
      <div class="map" style="background-image:url('${SCENE_SRC.hub}')">
        <div class="ambient" aria-hidden="true">
          <span class="float-cloud a"></span>
          <span class="float-cloud b"></span>
          <span class="butterfly"></span>
        </div>
      </div>
    </div>
  `
  const viewport = screen.querySelector<HTMLElement>('.viewport')!
  const map = screen.querySelector<HTMLElement>('.map')!

  for (const id of ANIMALS) {
    const game = GAMES[id]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `enclosure${game.available ? ' awake' : ' asleep'}`
    button.dataset.animal = id
    button.setAttribute('aria-label', game.available ? id : `${id}, sleeping`)
    const spot = SPOTS[id]
    button.style.left = `${spot[0]}%`
    button.style.top = `${spot[1]}%`
    button.innerHTML = `
      <span class="buddy-slot"><img class="buddy" alt="" src="${CHARACTER_SRC[id]}" /></span>
      ${game.available ? '' : '<span class="zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>'}
      <span class="badges"></span>
    `
    button.addEventListener('click', () => onChoose(id, button))
    map.append(button)
  }

  const paintStars = () => {
    for (const id of ANIMALS) {
      const box = map.querySelector(`[data-animal="${id}"] .badges`)
      if (!box) continue
      box.replaceChildren()
      for (let i = 0; i < ctx.save.stars(id); i++) {
        const star = document.createElement('span')
        star.className = 'badge'
        star.innerHTML = iconStar
        box.append(star)
      }
    }
  }
  paintStars()

  const pan = attachPan(viewport, map)
  let framed = false
  let mode: 'cover' | 'contain' = 'cover'
  const place = () => {
    const vw = viewport.clientWidth
    const vh = viewport.clientHeight
    const coverW = Math.max(vw, vh * ART_RATIO)
    const coverH = coverW / ART_RATIO
    const cropX = 1 - vw / coverW
    const cropY = 1 - vh / coverH
    // Cover when only a sliver of trees is lost. Otherwise fit the whole
    // painting and let the blurred edges fill the bars, so every pen stays
    // on screen (phones in landscape, tablets).
    const next = cropX < 0.2 && cropY < 0.2 ? 'cover' : 'contain'
    const mapW = next === 'cover' ? coverW : Math.min(vw, vh * ART_RATIO)
    const mapH = mapW / ART_RATIO
    map.style.width = `${mapW}px`
    map.style.height = `${mapH}px`
    pan.clamp()
    if (!framed || next !== mode) {
      mode = next
      framed = true
      if (next === 'contain') {
        pan.jump((vw - mapW) / 2, (vh - mapH) / 2)
      } else {
        const focusY = mapH * (SPOTS.elephant[1] / 100)
        pan.jump((vw - mapW) / 2, vh * 0.72 - focusY)
      }
    }
  }
  place()
  const observer = new ResizeObserver(place)
  observer.observe(viewport)

  const sun = createSun('Grown-up settings. Press and hold.', () => ctx.openSettings())
  const home = document.createElement('button')
  home.type = 'button'
  home.className = 'icon-btn book'
  home.setAttribute('aria-label', 'tiny zoo')
  home.innerHTML = iconBook
  home.addEventListener('click', () => {
    ctx.audio.play('ui')
    ctx.go({ name: 'title' })
  })
  screen.append(home, sun)

  function onChoose(id: AnimalId, button: HTMLButtonElement) {
    if (pan.consumed()) return
    ctx.audio.unlock()
    const game = GAMES[id]
    const buddy = button.querySelector('.buddy')
    buddy?.classList.remove('cheer')
    if (buddy instanceof HTMLElement) void buddy.offsetWidth
    buddy?.classList.add('cheer')
    if (!game.available || !game.create) {
      ctx.audio.play('snore')
      ctx.speak('sleep')
      button.classList.add('snore')
      window.setTimeout(() => button.classList.remove('snore'), 700)
      return
    }
    ctx.audio.play('tap')
    const rect = button.getBoundingClientRect()
    ctx.particles.burst(rect.left + rect.width / 2, rect.top + rect.height * 0.4, '#fff6c8', 14)
    window.setTimeout(() => ctx.go({ name: 'play', animal: id }), 240)
  }

  const onReset = () => paintStars()
  window.addEventListener('tinyzoo-progress-reset', onReset)
  ctx.speak('hub')
  const elephant = map.querySelector<HTMLElement>('[data-animal="elephant"]')
  const stopIdle = idleWatch(
    ctx.hand,
    () => elephant,
    () => ctx.speak('hub'),
  )

  return () => {
    stopIdle()
    observer.disconnect()
    pan.destroy()
    window.removeEventListener('tinyzoo-progress-reset', onReset)
  }
}
