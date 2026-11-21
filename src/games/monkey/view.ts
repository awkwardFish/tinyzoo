import { CHARACTER_SRC } from '../../assets/characters.ts'
import { iconBanana, iconStar } from '../../ui/icons.ts'
import type { GameApi, RunningGame } from '../types.ts'
import { createPop, lowestId, popAt, tick, type Balloon, type PopState } from './logic.ts'

function balloonGlyph(balloon: Balloon): string {
  if (balloon.kind === 'star') return iconStar
  if (balloon.kind === 'banana') return iconBanana()
  return '<span class="shine"></span>'
}

export function createMonkeyGame(api: GameApi): RunningGame {
  let state: PopState = createPop()
  let field: HTMLElement | null = null
  let meter: HTMLElement | null = null
  let mascot: HTMLImageElement | null = null
  let root: HTMLElement | null = null
  const nodes = new Map<number, HTMLDivElement>()
  let raf = 0
  let last = 0
  let dead = false
  let won = false

  const cheer = () => {
    if (!mascot) return
    mascot.classList.remove('cheer')
    void mascot.offsetWidth
    mascot.classList.add('cheer')
  }

  const paintPips = () => {
    if (!meter) return
    const pips = meter.querySelectorAll('.pip')
    pips.forEach((pip, index) => pip.classList.toggle('on', index < state.popped))
  }

  const sync = () => {
    if (!field) return
    const width = field.clientWidth
    const height = field.clientHeight
    const seen = new Set<number>()
    for (const balloon of state.balloons) {
      seen.add(balloon.id)
      let pos = nodes.get(balloon.id)
      if (!pos) {
        pos = document.createElement('div')
        pos.className = 'balloon-pos'
        const button = document.createElement('button')
        button.type = 'button'
        button.className = `balloon kind-${balloon.kind}`
        button.dataset.id = String(balloon.id)
        button.setAttribute('aria-label', balloon.kind === 'plain' ? 'Balloon' : 'Special balloon')
        button.innerHTML = `<span class="gloss"></span>${balloonGlyph(balloon)}<span class="string"></span>`
        if (balloon.kind === 'plain') {
          button.style.background = `radial-gradient(circle at 32% 28%, #fff 0 8%, hsl(${balloon.hue} 88% 64%) 9% 64%, hsl(${balloon.hue} 78% 46%) 100%)`
        }
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault()
          event.stopPropagation()
          onPop(balloon.id, button)
        })
        pos.append(button)
        field.append(pos)
        nodes.set(balloon.id, pos)
      }
      const sway = api.reducedMotion() ? 0 : Math.sin(balloon.phase * 1.6) * balloon.sway * width
      const x = balloon.x * width + sway
      const y = balloon.y * height
      pos.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
      const size =
        Math.max(84, Math.min(158, Math.min(width, height) * 0.2)) *
        (balloon.kind === 'plain' ? balloon.scale : balloon.scale + 0.08)
      const button = pos.querySelector('button')
      if (button) {
        button.style.width = `${size}px`
        button.style.height = `${size}px`
      }
    }
    for (const [id, node] of nodes) {
      if (!seen.has(id)) {
        node.remove()
        nodes.delete(id)
      }
    }
  }

  const onPop = (id: number, button: HTMLButtonElement) => {
    if (dead || won) return
    const result = popAt(state, id)
    if (!result.kind) return
    state = result.state
    const rect = button.getBoundingClientRect()
    const color = result.kind === 'star' ? '#ffd24a' : result.kind === 'banana' ? '#ffe14a' : '#ffffff'
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    api.particles.burst(cx, cy, color, result.kind === 'plain' ? 14 : 18)
    api.particles.burst(cx, cy, '#ffe14a', result.kind === 'plain' ? 6 : 12, true)
    api.play(result.kind === 'plain' ? 'pop' : 'special')
    cheer()
    paintPips()
    sync()
    if (result.done) {
      won = true
      api.play('cheer')
      window.setTimeout(() => {
        if (!dead) api.onWin()
      }, 420)
    }
  }

  const frame = (now: number) => {
    if (dead) return
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    const speed = api.reducedMotion() ? 0.65 : 1
    state = tick(state, dt * speed, Math.random)
    sync()
    raf = requestAnimationFrame(frame)
  }

  return {
    mount(stage) {
      root = document.createElement('div')
      root.className = 'monkey-game'
      meter = document.createElement('div')
      meter.className = 'meter'
      meter.setAttribute('aria-hidden', 'true')
      for (let i = 0; i < state.target; i++) {
        const pip = document.createElement('span')
        pip.className = 'pip'
        meter.append(pip)
      }
      field = document.createElement('div')
      field.className = 'field'
      const mascotWrap = document.createElement('div')
      mascotWrap.className = 'mascot-wrap'
      mascot = document.createElement('img')
      mascot.className = 'buddy'
      mascot.alt = ''
      mascot.src = CHARACTER_SRC.monkey
      mascotWrap.append(mascot)
      root.append(meter, field, mascotWrap)
      stage.append(root)
      last = performance.now()
      raf = requestAnimationFrame(frame)
    },
    unmount() {
      dead = true
      cancelAnimationFrame(raf)
      nodes.clear()
      root?.remove()
      root = null
    },
    hintEl() {
      const id = lowestId(state)
      if (id == null) return null
      return nodes.get(id)?.querySelector('button') ?? null
    },
  }
}
