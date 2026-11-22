import { SCENE_SRC } from '../assets/scenes.ts'
import { CHARACTER_SRC } from '../assets/characters.ts'
import type { AppContext } from '../app.ts'
import { type AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import { createSun } from '../ui/hold.ts'
import { iconBook, iconStar } from '../ui/icons.ts'

/** Reading order. A wide screen lays these in four columns, each on its own pen. */
const LAYOUT: AnimalId[] = ['hippo', 'turtle', 'giraffe', 'panda', 'lion', 'monkey', 'elephant', 'penguin']

/** Portrait foot points, as percentages of the tall artwork. */
const SPOTS: Record<AnimalId, [number, number]> = {
  turtle: [60, 18],
  hippo: [30, 25],
  panda: [70, 38],
  giraffe: [30, 49],
  monkey: [68, 54],
  lion: [36, 63],
  penguin: [68, 72],
  elephant: [38, 92],
}

/** Foot point and pen ellipse on the 16:9 landscape artwork, in fractions. */
const WIDE: Record<AnimalId, { x: number; y: number; cx: number; cy: number; rx: number; ry: number; s: number }> = {
  hippo: { x: 0.195, y: 0.385, cx: 0.195, cy: 0.345, rx: 0.09, ry: 0.08, s: 0.15 },
  turtle: { x: 0.405, y: 0.4, cx: 0.405, cy: 0.355, rx: 0.09, ry: 0.08, s: 0.14 },
  giraffe: { x: 0.6, y: 0.385, cx: 0.6, cy: 0.34, rx: 0.09, ry: 0.08, s: 0.15 },
  panda: { x: 0.8, y: 0.39, cx: 0.8, cy: 0.345, rx: 0.085, ry: 0.08, s: 0.14 },
  lion: { x: 0.185, y: 0.705, cx: 0.185, cy: 0.655, rx: 0.095, ry: 0.085, s: 0.15 },
  monkey: { x: 0.4, y: 0.705, cx: 0.4, cy: 0.655, rx: 0.095, ry: 0.085, s: 0.14 },
  elephant: { x: 0.6, y: 0.69, cx: 0.6, cy: 0.64, rx: 0.095, ry: 0.085, s: 0.15 },
  penguin: { x: 0.815, y: 0.7, cx: 0.815, cy: 0.655, rx: 0.085, ry: 0.08, s: 0.13 },
}

export function mountHub(screen: HTMLElement, ctx: AppContext): () => void {
  screen.classList.add('hub-screen')
  screen.dataset.screen = 'hub'
  screen.innerHTML = `
    <img class="hub-photo tall" alt="" src="${SCENE_SRC.hub}" />
    <img class="hub-photo wide" alt="" src="${SCENE_SRC.hubLand}" />
    <div class="pens"></div>
    <div class="hub-bar"></div>
  `
  const bar = screen.querySelector<HTMLElement>('.hub-bar')!
  const pens = screen.querySelector<HTMLElement>('.pens')!
  const tallPhoto = screen.querySelector<HTMLImageElement>('.hub-photo.tall')!
  const widePhoto = screen.querySelector<HTMLImageElement>('.hub-photo.wide')!

  for (const id of LAYOUT) {
    const game = GAMES[id]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'enclosure'
    button.dataset.animal = id
    button.setAttribute('aria-label', id)
    const wide = WIDE[id]
    button.dataset.cx = String(wide.cx)
    button.dataset.cy = String(wide.cy)
    button.dataset.rx = String(wide.rx)
    button.dataset.ry = String(wide.ry)
    button.innerHTML = `
      <span class="ground" aria-hidden="true"></span>
      <span class="buddy-slot">
        <img class="buddy" alt="" src="${CHARACTER_SRC[id]}" />
        <span class="pen-blink" aria-hidden="true"><i></i><i></i></span>
      </span>
      <span class="badges"></span>
    `
    if (!game.available || !game.create) button.dataset.locked = 'yes'
    button.addEventListener('click', () => onChoose(id, button))
    pens.append(button)
  }

  const paintStars = () => {
    for (const id of LAYOUT) {
      const box = pens.querySelector(`[data-animal="${id}"] .badges`)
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
  bar.append(home, sun)

  function onChoose(id: AnimalId, button: HTMLButtonElement) {
    ctx.audio.unlock()
    const game = GAMES[id]
    const buddy = button.querySelector('.buddy')
    buddy?.classList.remove('cheer')
    if (buddy instanceof HTMLElement) void buddy.offsetWidth
    buddy?.classList.add('cheer')
    if (!game.available || !game.create) {
      ctx.audio.play('ui')
      button.classList.add('nudge')
      window.setTimeout(() => button.classList.remove('nudge'), 500)
      return
    }
    ctx.audio.play('tap')
    const rect = button.getBoundingClientRect()
    ctx.particles.burst(rect.left + rect.width / 2, rect.top + rect.height * 0.45, '#fff6c8', 14)
    window.setTimeout(() => ctx.go({ name: 'play', animal: id }), 240)
  }

  const place = () => {
    const wide = screen.clientWidth > screen.clientHeight
    screen.dataset.layout = wide ? 'wide' : 'tall'
    const photo = wide ? widePhoto : tallPhoto
    const box = screen.getBoundingClientRect()
    const nw = photo.naturalWidth || (wide ? 1280 : 720)
    const nh = photo.naturalHeight || (wide ? 720 : 1280)
    const scale = Math.max(box.width / nw, box.height / nh)
    const dw = nw * scale
    const dh = nh * scale
    const ox = (box.width - dw) / 2
    const oy = (box.height - dh) / 2
    for (const id of LAYOUT) {
      const button = pens.querySelector<HTMLElement>(`[data-animal="${id}"]`)
      if (!button) continue
      if (wide) {
        const spot = WIDE[id]
        const size = spot.s * dw
        button.style.left = `${ox + spot.x * dw}px`
        button.style.top = `${oy + spot.y * dh}px`
        button.style.width = `${size}px`
        button.style.height = `${size}px`
        button.style.transform = 'translate(-50%, -92%)'
      } else {
        const spot = SPOTS[id]
        button.style.left = `${ox + (spot[0] / 100) * dw}px`
        button.style.top = `${oy + (spot[1] / 100) * dh}px`
        button.style.width = `${0.26 * dw}px`
        button.style.height = `${0.15 * dh}px`
        button.style.transform = 'translate(-50%, -100%)'
      }
    }
  }
  place()
  tallPhoto.addEventListener('load', place)
  widePhoto.addEventListener('load', place)
  const observer = new ResizeObserver(place)
  observer.observe(screen)

  const onReset = () => paintStars()
  window.addEventListener('tinyzoo-progress-reset', onReset)
  ctx.speak('hub')

  return () => {
    observer.disconnect()
    window.removeEventListener('tinyzoo-progress-reset', onReset)
  }
}
