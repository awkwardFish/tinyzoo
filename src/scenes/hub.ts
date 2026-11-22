import { SCENE_SRC } from '../assets/scenes.ts'
import { CHARACTER_SRC } from '../assets/characters.ts'
import type { AppContext } from '../app.ts'
import { type AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import { createSun } from '../ui/hold.ts'
import { iconBook, iconStar } from '../ui/icons.ts'

/** Reading order. A wide screen lays these in four columns, each on its own pen. */
const LAYOUT: AnimalId[] = ['hippo', 'turtle', 'giraffe', 'panda', 'lion', 'monkey', 'elephant', 'penguin']

const PEN: Record<AnimalId, string> = {
  hippo: 'mud',
  turtle: 'pond',
  giraffe: 'tree',
  panda: 'bamboo',
  lion: 'rock',
  monkey: 'leaf',
  elephant: 'flowers',
  penguin: 'ice',
}

/** Centers of the painted pens, used when the whole portrait artwork is on screen. */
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

export function mountHub(screen: HTMLElement, ctx: AppContext): () => void {
  screen.classList.add('hub-screen')
  screen.dataset.screen = 'hub'
  screen.innerHTML = `
    <div class="hub-sky" style="background-image:url('${SCENE_SRC.hub}')"></div>
    <div class="hub-bar">
      <div class="ambient" aria-hidden="true">
        <span class="float-cloud a"></span>
        <span class="float-cloud b"></span>
      </div>
    </div>
    <div class="pens"></div>
  `
  const bar = screen.querySelector<HTMLElement>('.hub-bar')!
  const pens = screen.querySelector<HTMLElement>('.pens')!
  pens.style.setProperty('--hub', `url('${SCENE_SRC.hub}')`)

  for (const id of LAYOUT) {
    const game = GAMES[id]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'enclosure'
    button.dataset.animal = id
    button.setAttribute('aria-label', id)
    button.innerHTML = `
      <span class="pen pen-${PEN[id]}" data-pen="${id}"></span>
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
    for (const id of LAYOUT) {
      const button = pens.querySelector<HTMLElement>(`[data-animal="${id}"]`)
      if (!button) continue
      if (wide) {
        button.style.left = ''
        button.style.top = ''
        button.style.width = ''
        button.style.height = ''
      } else {
        const spot = SPOTS[id]
        button.style.left = `${spot[0]}%`
        button.style.top = `${spot[1]}%`
        button.style.width = '34%'
        button.style.height = '20%'
      }
    }
  }
  place()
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
