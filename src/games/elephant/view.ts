import { CHARACTER_SRC } from '../../assets/characters.ts'
import type { GameApi, RunningGame } from '../types.ts'
import { faceSvg, pawSvg } from './faces.ts'
import { deal, flip, hintIndex, resolveMismatch, type MemoryState } from './logic.ts'

function columns(count: number, width: number): number {
  if (count <= 4) return 2
  if (count === 6) return width >= 520 ? 3 : 2
  return width >= 720 ? 4 : 2
}

export function createElephantGame(api: GameApi): RunningGame {
  let state: MemoryState = deal(0, Math.random)
  let root: HTMLElement | null = null
  let grid: HTMLElement | null = null
  let mascot: HTMLImageElement | null = null
  let buttons: HTMLButtonElement[] = []
  let timer = 0
  let dead = false

  const clearTimer = () => {
    window.clearTimeout(timer)
    timer = 0
  }

  const cheer = () => {
    if (!mascot) return
    mascot.classList.remove('cheer')
    void mascot.offsetWidth
    mascot.classList.add('cheer')
  }

  const sync = () => {
    buttons.forEach((button, index) => {
      const card = state.cards[index]
      if (!card) return
      button.classList.toggle('up', card.up || card.matched)
      button.classList.toggle('matched', card.matched)
      button.setAttribute('aria-label', card.up || card.matched ? card.face : 'Card')
    })
  }

  const layout = () => {
    if (!root || !grid) return
    const count = state.cards.length
    const cols = columns(count, root.clientWidth)
    const rows = Math.ceil(count / cols)
    const gap = 12
    const availW = grid.clientWidth
    const availH = Math.max(80, grid.clientHeight)
    let cardW = (availW - gap * (cols - 1)) / cols
    let cardH = (availH - gap * (rows - 1)) / rows
    cardW = Math.min(cardW, cardH / 1.18, 210)
    cardW = Math.max(72, cardW)
    cardH = cardW * 1.18
    grid.style.gridTemplateColumns = `repeat(${cols}, ${cardW}px)`
    grid.style.gap = `${gap}px`
    for (const button of buttons) {
      button.style.width = `${cardW}px`
      button.style.height = `${cardH}px`
    }
  }

  const build = () => {
    if (!grid) return
    clearTimer()
    grid.replaceChildren()
    buttons = state.cards.map((card, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'card'
      button.dataset.index = String(index)
      button.dataset.face = card.face
      button.innerHTML = `<span class="card-inner"><span class="face back">${pawSvg}</span><span class="face front">${faceSvg(card.face, `${card.id}`)}</span></span>`
      button.addEventListener('click', () => onFlip(index))
      grid?.append(button)
      return button
    })
    sync()
    requestAnimationFrame(layout)
  }

  const onFlip = (index: number) => {
    if (dead) return
    const result = flip(state, index)
    if (result.effect.type === 'none') return
    state = result.state
    sync()
    if (result.effect.type === 'flip') api.play('tap')
    if (result.effect.type === 'mismatch') {
      api.play('miss')
      for (const open of state.open) buttons[open]?.classList.add('wobble')
      clearTimer()
      timer = window.setTimeout(() => {
        if (dead) return
        state = resolveMismatch(state)
        for (const cardButton of buttons) cardButton.classList.remove('wobble')
        sync()
      }, 850)
    }
    if (result.effect.type === 'match' || result.effect.type === 'round-clear' || result.effect.type === 'win') {
      api.play('match')
      const face = state.cards[index]?.face
      for (const cardButton of buttons) {
        if (cardButton.dataset.face !== face || !cardButton.classList.contains('matched')) continue
        const pair = cardButton.getBoundingClientRect()
        const px = pair.left + pair.width / 2
        const py = pair.top + pair.height / 2
        api.particles.burst(px, py, '#ffd24a', 12, true)
        api.particles.burst(px, py, '#fff', 8)
      }
      cheer()
    }
    if (result.effect.type === 'round-clear') {
      api.speak('elephantClear')
      clearTimer()
      timer = window.setTimeout(() => {
        if (dead) return
        state = deal(state.round + 1, Math.random)
        build()
      }, 950)
    }
    if (result.effect.type === 'win') {
      clearTimer()
      timer = window.setTimeout(() => {
        if (!dead) api.onWin()
      }, 650)
    }
  }

  let observer: ResizeObserver | null = null

  return {
    mount(stage) {
      root = document.createElement('div')
      root.className = 'elephant-game'
      const mascotWrap = document.createElement('div')
      mascotWrap.className = 'mascot-wrap'
      mascot = document.createElement('img')
      mascot.className = 'buddy'
      mascot.alt = ''
      mascot.src = CHARACTER_SRC.elephant
      mascotWrap.append(mascot)
      grid = document.createElement('div')
      grid.className = 'grid'
      root.append(mascotWrap, grid)
      stage.append(root)
      build()
      observer = new ResizeObserver(() => layout())
      observer.observe(root)
    },
    unmount() {
      dead = true
      clearTimer()
      observer?.disconnect()
      root?.remove()
      root = null
    },
    hintEl() {
      const index = hintIndex(state)
      return index == null ? null : (buttons[index] ?? null)
    },
  }
}
