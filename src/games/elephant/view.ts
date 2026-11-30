import { createRig, greetOnce, type Rig } from '../../fx/rive.ts'
import type { GameApi, RunningGame } from '../types.ts'
import { faceSvg, pawSvg } from './faces.ts'
import { deal, finishPreview, flip, hintIndex, PREVIEW_MS, resolveMismatch, startPreview, type MemoryState } from './logic.ts'

function columns(count: number, width: number): number {
  if (count <= 4) return 2
  if (count === 6) return width >= 520 ? 3 : 2
  return width >= 720 ? 4 : 2
}

export function createElephantGame(api: GameApi): RunningGame {
  let state: MemoryState = deal(0, Math.random)
  let root: HTMLElement | null = null
  let grid: HTMLElement | null = null
  let mascot: Rig | null = null
  let buttons: HTMLButtonElement[] = []
  let timer = 0
  let dead = false
  let accepting = false
  let timerEl: HTMLElement | null = null
  let previewRaf = 0

  const clearTimer = () => {
    window.clearTimeout(timer)
    timer = 0
  }

  const cheer = () => {
    mascot?.fire('happy')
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

  const showTimer = () => {
    timerEl?.remove()
    cancelAnimationFrame(previewRaf)
    const ring = document.createElement('div')
    ring.className = 'preview-timer'
    ring.setAttribute('aria-hidden', 'true')
    ring.innerHTML = `
      <svg class="preview-ring" viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="15.5" pathLength="100"></circle>
      </svg>
      <span class="preview-sun"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="14" cy="16" r="2.2" fill="#6a4632"/><circle cx="26" cy="16" r="2.2" fill="#6a4632"/><path d="M14 24c3 4 9 4 12 0" fill="none" stroke="#6a4632" stroke-width="2.2" stroke-linecap="round"/></svg></span>
    `
    root?.append(ring)
    timerEl = ring
    const circle = ring.querySelector('circle')
    const started = performance.now()
    const shrink = (now: number) => {
      if (timerEl !== ring || !circle) return
      const t = Math.min(1, (now - started) / PREVIEW_MS)
      circle.style.strokeDashoffset = String(100 * t)
      if (t < 1) previewRaf = requestAnimationFrame(shrink)
    }
    previewRaf = requestAnimationFrame(shrink)
  }

  const hideTimer = () => {
    cancelAnimationFrame(previewRaf)
    timerEl?.remove()
    timerEl = null
  }

  const beginPreview = () => {
    accepting = false
    state = startPreview(state)
    build()
    showTimer()
    if (state.round > 0) api.speak('elephantIntro')
    const stagger = api.reducedMotion() ? 0 : 70
    timer = window.setTimeout(() => {
      if (dead) return
      buttons.forEach((button, index) => {
        const inner = button.querySelector('.card-inner')
        if (inner instanceof HTMLElement) inner.style.transitionDelay = `${index * stagger}ms`
      })
      state = finishPreview(state)
      sync()
      hideTimer()
      const wait = stagger * Math.max(0, buttons.length - 1) + (api.reducedMotion() ? 40 : 480)
      timer = window.setTimeout(() => {
        if (dead) return
        for (const button of buttons) {
          const inner = button.querySelector('.card-inner')
          if (inner instanceof HTMLElement) inner.style.transitionDelay = ''
        }
        accepting = true
      }, wait)
    }, PREVIEW_MS)
  }

  const build = () => {
    if (!grid) return
    grid.replaceChildren()
    buttons = state.cards.map((card, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'card no-flip'
      button.dataset.index = String(index)
      button.dataset.face = card.face
      button.innerHTML = `<span class="card-inner"><span class="face back">${pawSvg}</span><span class="face front">${faceSvg(card.face, `${card.id}`)}</span></span>`
      button.addEventListener('click', () => onFlip(index))
      grid?.append(button)
      return button
    })
    sync()
    requestAnimationFrame(() => {
      for (const button of buttons) button.classList.remove('no-flip')
      layout()
    })
  }

  const onFlip = (index: number) => {
    if (dead || !accepting || state.preview) return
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
        beginPreview()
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
      mascot = createRig('elephant', { className: 'mascot-rig' })
      mascotWrap.append(mascot.el)
      // Touching him gets a reaction; he never sits on top of a card.
      mascotWrap.addEventListener('pointerdown', () => mascot?.fire('tap'))
      greetOnce(mascot, 'elephant-game', 200)
      grid = document.createElement('div')
      grid.className = 'grid'
      root.append(mascotWrap, grid)
      stage.append(root)
      beginPreview()
      observer = new ResizeObserver(() => layout())
      observer.observe(root)
    },
    unmount() {
      dead = true
      clearTimer()
      cancelAnimationFrame(previewRaf)
      observer?.disconnect()
      mascot?.destroy()
      mascot = null
      root?.remove()
      root = null
    },
    hintEl() {
      const index = hintIndex(state)
      return index == null ? null : (buttons[index] ?? null)
    },
  }
}
