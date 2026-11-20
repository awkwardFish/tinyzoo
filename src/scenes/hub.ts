import { CHARACTER_SRC } from '../assets/characters.ts'
import type { AppContext } from '../app.ts'
import { ANIMALS, type AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import { idleWatch } from '../ui/hand.ts'
import { createSun } from '../ui/hold.ts'
import { iconStar } from '../ui/icons.ts'
import { attachPan } from './pan.ts'

const PADS: Record<AnimalId, string> = {
  elephant: 'grass',
  penguin: 'ice',
  lion: 'sand',
  monkey: 'grass',
  giraffe: 'grass',
  panda: 'bamboo',
  hippo: 'pond',
  turtle: 'pond',
}

const PORTRAIT: Record<AnimalId, [number, number]> = {
  elephant: [6, 5],
  penguin: [52, 14],
  lion: [4, 27],
  monkey: [50, 39],
  giraffe: [6, 52],
  panda: [50, 64],
  hippo: [4, 76],
  turtle: [48, 86],
}

const LANDSCAPE: Record<AnimalId, [number, number]> = {
  elephant: [2, 14],
  penguin: [15, 62],
  lion: [28, 12],
  monkey: [40, 60],
  giraffe: [53, 12],
  panda: [65, 60],
  hippo: [77, 14],
  turtle: [88, 58],
}

const PROPS: Record<AnimalId, string> = {
  elephant: '<i class="puddle"></i>',
  penguin: '<i class="ice-shine"></i>',
  lion: '<i class="rock"></i>',
  monkey: '<i class="vine"></i>',
  giraffe: '<i class="acacia"></i>',
  panda: '<i class="bamboo"></i><i class="bamboo b"></i>',
  hippo: '<i class="ripple"></i>',
  turtle: '<i class="lily"></i>',
}

export function mountHub(screen: HTMLElement, ctx: AppContext): () => void {
  screen.classList.add('hub-screen')
  screen.dataset.screen = 'hub'
  screen.innerHTML = `
    <div class="viewport">
      <div class="map">
        <div class="map-sky"></div>
      </div>
    </div>
  `
  const viewport = screen.querySelector<HTMLElement>('.viewport')!
  const map = screen.querySelector<HTMLElement>('.map')!
  decorate(map)

  for (const id of ANIMALS) {
    const game = GAMES[id]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `enclosure${game.available ? ' awake' : ' asleep'}`
    button.dataset.animal = id
    button.setAttribute('aria-label', game.available ? id : `${id}, sleeping`)
    button.innerHTML = `
      <span class="pad ${PADS[id]}">${PROPS[id]}</span>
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
  const place = () => {
    const landscape = viewport.clientWidth > viewport.clientHeight
    map.classList.toggle('is-landscape', landscape)
    map.classList.toggle('is-portrait', !landscape)
    const layout = landscape ? LANDSCAPE : PORTRAIT
    for (const id of ANIMALS) {
      const spot = layout[id]
      const el = map.querySelector<HTMLElement>(`[data-animal="${id}"]`)
      if (!el || !spot) continue
      el.style.left = `${spot[0]}%`
      el.style.top = `${spot[1]}%`
    }
    pan.clamp()
  }
  place()
  const observer = new ResizeObserver(place)
  observer.observe(viewport)

  const sun = createSun('Grown-up settings. Press and hold.', () => ctx.openSettings())
  const home = document.createElement('button')
  home.type = 'button'
  home.className = 'mini-logo'
  home.setAttribute('aria-label', 'tiny zoo')
  home.innerHTML = `<span>t</span><span>Z</span>`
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
    ctx.particles.burst(rect.left + rect.width / 2, rect.top + rect.height * 0.35, '#fff6c8', 14)
    window.setTimeout(() => ctx.go({ name: 'play', animal: id }), 240)
  }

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
  }
}

function decorate(map: HTMLElement) {
  const bits: Array<[string, number, number]> = [
    ['tree', 18, 22],
    ['tree small', 78, 30],
    ['tree', 30, 58],
    ['tree small', 72, 72],
    ['flower pink', 22, 10],
    ['flower yellow', 40, 24],
    ['flower white', 8, 46],
    ['flower orange', 86, 20],
    ['flower purple', 16, 70],
    ['flower pink', 60, 84],
    ['flower yellow', 34, 90],
    ['stone', 28, 12],
    ['stone', 38, 22],
    ['stone', 24, 36],
    ['stone', 42, 48],
    ['stone', 22, 62],
    ['stone', 40, 74],
    ['stone', 26, 86],
    ['cloud-bit', 12, 4],
    ['cloud-bit b', 60, 2],
    ['cloud-bit', 40, 8],
  ]
  for (const [kind, x, y] of bits) {
    const el = document.createElement('span')
    el.className = `deco ${kind}`
    el.style.left = `${x}%`
    el.style.top = `${y}%`
    map.append(el)
  }
}
