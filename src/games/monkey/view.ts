import monkeyRaise from '../../assets/characters/monkey-raise.webp'
import { SCENE_SRC } from '../../assets/scenes.ts'
import { iconBird, iconLock } from '../../ui/icons.ts'
import type { GameApi, RunningGame } from '../types.ts'
import {
  COLORS,
  LEVEL_COUNT,
  SHAPE_INK,
  createRound,
  seedFlight,
  ensureAnchor,
  ensureDecoy,
  makeTarget,
  laneCountFor,
  matches,
  popBalloon,
  promptLine,
  sceneFor,
  specFor,
  starsFor,
  tick,
  type Balloon,
  type BalloonColor,
  type BalloonShape,
  type RoundState,
  type SceneId,
  type Target,
} from './logic.ts'
import type { MonkeyProgress } from './progress.ts'

interface FlightSpot {
  pos: HTMLElement
  x: number
  y: number
  r: number
}

/** Keep rising balloons out of the monkey, the jar, and each other. Sway is already in x. */
function spreadFlight(
  items: FlightSpot[],
  width: number,
  blocks: { left: number; right: number; top: number; bottom: number }[],
) {
  const gap = 14
  const clearOf = (item: FlightSpot, block: { left: number; right: number; top: number; bottom: number }) => {
    if (item.y + item.r < block.top + 2 || item.y - item.r > block.bottom - 2) return item.x
    if (item.x + item.r < block.left + 2 || item.x - item.r > block.right - 2) return item.x
    const minX = item.r + 6
    const maxX = width - item.r - 6
    const rightSlot = block.right + item.r + 12
    const leftSlot = block.left - item.r - 12
    const rightOk = rightSlot <= maxX
    const leftOk = leftSlot >= minX
    if (rightOk && leftOk) return Math.abs(rightSlot - item.x) <= Math.abs(item.x - leftSlot) ? rightSlot : leftSlot
    if (rightOk) return rightSlot
    if (leftOk) return leftSlot
    return Math.min(maxX, Math.max(minX, item.x))
  }
  for (let pass = 0; pass < 5; pass++) {
    for (const item of items) {
      item.x = Math.min(width - item.r - 6, Math.max(item.r + 6, item.x))
      for (const block of blocks) item.x = clearOf(item, block)
      item.x = Math.min(width - item.r - 6, Math.max(item.r + 6, item.x))
    }
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i]
        const b = items[j]
        if (!a || !b) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const min = a.r + b.r + gap
        const dist = Math.hypot(dx, dy) || 0.001
        if (dist >= min) continue
        const push = (min - dist) / 2
        const ux = Math.abs(dx) < 0.5 ? (i % 2 === 0 ? -1 : 1) : dx / dist
        a.x -= ux * push
        b.x += ux * push
      }
    }
  }
  for (const item of items) {
    item.x = Math.min(width - item.r - 6, Math.max(item.r + 6, item.x))
    for (const block of blocks) item.x = clearOf(item, block)
    item.x = Math.min(width - item.r - 6, Math.max(item.r + 6, item.x))
  }
}

/** Last word on x: a balloon beside the monkey, ring, or jar steps into an open gap. */
function parkClear(
  items: FlightSpot[],
  blocks: { left: number; right: number; top: number; bottom: number }[],
  width: number,
) {
  for (const item of items) {
    const forbidden: [number, number][] = []
    for (const block of blocks) {
      if (item.y + item.r < block.top || item.y - item.r > block.bottom) continue
      forbidden.push([block.left - item.r - 2, block.right + item.r + 2])
    }
    if (forbidden.length === 0) continue
    forbidden.sort((a, b) => a[0] - b[0])
    const start = item.r + 6
    const end = width - item.r - 6
    const gaps: [number, number][] = []
    let cursor = start
    for (const [from, to] of forbidden) {
      if (from > cursor) gaps.push([cursor, Math.min(from, end)])
      cursor = Math.max(cursor, to)
    }
    if (cursor < end) gaps.push([cursor, end])
    const open = gaps.filter(([from, to]) => to - from > 2)
    if (open.length === 0) {
      const leftEdge = Math.max(
        ...blocks.filter((block) => item.y + item.r > block.top && item.y - item.r < block.bottom && block.right < width * 0.62).map((block) => block.right),
        start,
      )
      const rightEdge = Math.min(
        ...blocks.filter((block) => item.y + item.r > block.top && item.y - item.r < block.bottom && block.left > width * 0.38).map((block) => block.left),
        end,
      )
      if (rightEdge > leftEdge) item.x = Math.min(end, Math.max(start, (leftEdge + rightEdge) / 2))
      continue
    }
    let best = open[0]!
    let bestDist = Infinity
    for (const gap of open) {
      const clamped = Math.min(gap[1], Math.max(gap[0], item.x))
      const dist = Math.abs(clamped - item.x)
      if (dist < bestDist) {
        bestDist = dist
        best = gap
      }
    }
    item.x = Math.min(best[1], Math.max(best[0], item.x))
  }
}

function buzz(pattern: number | number[]) {
  const vibrate = navigator.vibrate?.bind(navigator)
  if (!vibrate) return
  try {
    vibrate(pattern)
  } catch {
    /* some browsers throw if haptics are blocked */
  }
}

const iconLevels = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="16" cy="46" r="7" fill="#ff8a2a"/><circle cx="32" cy="30" r="7" fill="#3aa0ff"/><circle cx="48" cy="16" r="7" fill="#ffd23a"/><path d="M21 42c7-6 8-8 14-14s8-8 16-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`

export function createMonkeyGame(api: GameApi): RunningGame {
  const poseReady = typeof Image === 'undefined' ? null : new Image()
  if (poseReady) poseReady.src = monkeyRaise
  let progress: MonkeyProgress = api.loadMonkey()
  let level = progress.unlocked
  let state: RoundState = createRound(level, Math.random)
  let mode: 'map' | 'play' = 'play'
  let justUnlocked: number | null = null
  let root: HTMLElement | null = null
  let field: HTMLElement | null = null
  let meter: HTMLElement | null = null
  let badge: HTMLElement | null = null
  let mascot: HTMLImageElement | null = null
  let caught: BalloonColor[] = []
  const nodes = new Map<number, HTMLDivElement>()
  let raf = 0
  let last = 0
  let dead = false
  let celebrating = false
  let ready = false
  let retryTimer = 0
  const introTimer = 0
  let winTimer = 0
  let roundToken = 0
  let savedToken = -1
  let advancing = false
  let loop = 0
  let lastCorrect = 0
  let lastSpoken = 0
  let shownFilled = 0
  const recentTap = new Map<number, number>()

  const trackFx = (node: HTMLElement, ms: number) => {
    node.dataset.born = String(performance.now())
    const done = () => node.remove()
    node.addEventListener('animationend', done)
    window.setTimeout(done, ms)
  }

  const sweepFx = () => {
    root?.querySelectorAll<HTMLElement>('.plus-one, .pop-check, .banana-fall, .toss-banana, .fly-bird').forEach((node) => {
      if (performance.now() - Number(node.dataset.born || 0) > 1100) node.remove()
    })
  }

  const pose = (name: 'hmm' | 'happy' | 'bye-pose') => {
    if (!badge) return
    badge.classList.remove('hmm', 'happy', 'bye-pose', 'redirect')
    void badge.offsetWidth
    badge.classList.add(name)
    window.setTimeout(() => {
      badge?.classList.remove(name)
      if (name === 'hmm') badge?.classList.add('redirect')
    }, name === 'hmm' ? 520 : 700)
    if (name === 'hmm') {
      window.setTimeout(() => badge?.classList.remove('redirect'), 1200)
    }
  }

  const paintChrome = () => {
    if (!meter || !badge) return
    meter.dataset.filled = String(caught.length)
    meter.dataset.goal = String(state.target.goal)
    meter.style.setProperty('--goal', String(Math.max(1, state.target.goal)))
    const stack = meter.querySelector<HTMLElement>('.jar-glass')
    if (stack) pileCandies(stack, caught, state.target.goal, caught.length > shownFilled)
    shownFilled = caught.length
    badge.hidden = false
    paintHold(badge, state.target)
  }

  const bye = () => pose('bye-pose')

  const launchBird = (x: number, y: number) => {
    if (!field) return
    const bird = document.createElement('span')
    bird.className = 'fly-bird'
    bird.innerHTML = iconBird
    bird.style.left = `${x - field.getBoundingClientRect().left}px`
    bird.style.top = `${y - field.getBoundingClientRect().top}px`
    field.append(bird)
    window.setTimeout(() => bird.remove(), 1200)
  }

  const playBand = () => {
    const host = field?.getBoundingClientRect()
    const width = host?.width ?? 0
    const height = host?.height ?? 0
    const hold = root?.querySelector('.hold')?.getBoundingClientRect()
    const jar = root?.querySelector('.jar')?.getBoundingClientRect()
    const left = hold && host ? hold.right - host.left + 8 : 8
    const right = jar && host ? jar.left - host.left - 8 : Math.max(80, width - 8)
    const free = Math.max(72, right - left)
    return { left, right, free, size: bodySize(width, height, free), width, height }
  }

  const sync = () => {
    if (!field || mode !== 'play') return
    const height = field.clientHeight
    const example = badge?.querySelector<HTMLElement>('.example')
    const heldBox = badge?.querySelector<HTMLElement>('.held')
    if (example && heldBox) {
      const band = playBand()
      let held = Math.round(band.size * 1.05)
      if (state.target.size === 'small') held = Math.round(held * 0.62)
      if (state.target.size === 'big' || state.target.mode === 'finale') held = Math.round(held * 1.22)
      heldBox.style.width = `${held}px`
      heldBox.style.height = `${held}px`
      example.style.width = '100%'
      example.style.height = '100%'
    }
    const seen = new Set<number>()
    const shown: number[] = []
    const flight: { pos: HTMLElement; x: number; y: number; r: number }[] = []
    for (const balloon of state.balloons) {
      seen.add(balloon.id)
      let pos = nodes.get(balloon.id)
      if (!pos) {
        pos = document.createElement('div')
        pos.className = 'balloon-pos'
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'balloon'
        button.dataset.id = String(balloon.id)
        const ring = document.createElement('span')
        ring.className = 'tap-ring'
        const face = document.createElement('span')
        face.className = 'balloon-face'
        button.append(ring, face)
        button.addEventListener('pointerdown', (event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          event.preventDefault()
          event.stopPropagation()
          onPop(balloon.id, button)
        })
        paintBalloon(button, balloon, matches(balloon, state.target))
        pos.append(button)
        field.append(pos)
        nodes.set(balloon.id, pos)
      }
      const button = pos.querySelector('button')
      const band = playBand()
      let graphic = balloon.boss ? Math.min(band.size * 2.2, height * 0.42) : band.size * balloon.scale
      const haloBox = root?.querySelector('.halo')?.getBoundingClientRect()
      const jarBox = root?.querySelector('.jar')?.getBoundingClientRect()
      const holdBox = root?.querySelector('.hold')?.getBoundingClientRect()
      if (haloBox && jarBox && holdBox && !balloon.boss) {
        const gap = jarBox.left - Math.max(haloBox.right, holdBox.right)
        if (gap > 48) graphic = Math.min(graphic, Math.max(56, gap - 18))
      }
      const sway = api.reducedMotion() || balloon.boss ? 0 : Math.sin(balloon.phase * 1.15) * Math.min(12, graphic * 0.16)
      const y = balloon.y * height
      const reach = graphic / 2
      const minX = reach + 8
      const maxX = Math.max(minX + 4, band.width - reach - 8)
      const x = balloon.boss ? band.width / 2 : minX + balloon.x * (maxX - minX) + sway
      flight.push({ pos, x, y, r: reach })
      pos.dataset.homeX = String(x)
      if (button) {
        button.style.width = `${graphic}px`
        button.style.height = `${graphic}px`
        const face = button.querySelector<HTMLElement>('.balloon-face')
        if (face) face.style.transform = `rotate(${Math.sin(balloon.phase * 1.15) * 8}deg)`
        const match = balloon.boss || matches(balloon, state.target)
        button.dataset.match = match ? 'yes' : 'no'
        button.dataset.y = balloon.y.toFixed(3)
        button.dataset.hint = 'no'
        button.classList.toggle('guide', Boolean(balloon.guide) && match)
        pos.style.zIndex = '6'
        button.hidden = false
        pos.hidden = false
        const top = y - graphic / 2
        const bottom = y + graphic / 2
        const onScreen = bottom > 2 && top < height - 2
        button.style.pointerEvents = onScreen ? 'auto' : 'none'
        if (onScreen) shown.push(balloon.id)
      }
    }
    const host = field.getBoundingClientRect()
    const zone = (selector: string, pad: number) => {
      const rect = root?.querySelector(selector)?.getBoundingClientRect()
      if (!rect || rect.width < 8 || rect.height < 8) return null
      return {
        left: rect.left - host.left - pad,
        right: rect.right - host.left + pad,
        top: rect.top - host.top - pad,
        bottom: rect.bottom - host.top + pad,
      }
    }
    const reserved = [zone('.halo', 4), zone('.hold', 4), zone('.perch', 4), zone('.jar', 6)].filter(
      (rect): rect is { left: number; right: number; top: number; bottom: number } => Boolean(rect),
    )
    const blocks = [zone('.sky-cloud', 8), ...reserved].filter(
      (rect): rect is { left: number; right: number; top: number; bottom: number } => Boolean(rect),
    )
    spreadFlight(flight, field.clientWidth, blocks)
    parkClear(flight, reserved, field.clientWidth)
    for (const item of flight) {
      item.pos.style.transform = `translate3d(${item.x}px, ${item.y}px, 0) translate(-50%, -50%)`
    }
    const quiet = performance.now() - lastCorrect
    let hint: number | null = null
    if (ready && quiet >= 3000) {
      let best: Balloon | null = null
      for (const id of shown) {
        const item = state.balloons.find((balloon) => balloon.id === id)
        if (!item || item.boss || !matches(item, state.target)) continue
        if (!best || item.y > best.y) best = item
      }
      hint = best?.id ?? null
    }
    const ripple = ready && performance.now() - lastCorrect >= 3000
    if (hint != null) {
      const node = nodes.get(hint)
      const button = node?.querySelector('button')
      if (node && button) {
        button.dataset.hint = 'yes'
        node.style.zIndex = '7'
        const item = state.balloons.find((balloon) => balloon.id === hint)
        button.classList.toggle('show-ripple', ripple && Boolean(item && item.y > 0.08 && item.y < 0.92))
      }
    }
    for (const node of nodes.values()) {
      const button = node.querySelector('button')
      if (button && button.dataset.hint !== 'yes') button.classList.remove('show-ripple')
    }
    for (const [id, node] of nodes) {
      if (!seen.has(id)) {
        node.remove()
        nodes.delete(id)
      }
    }
  }

  const win = () => {
    if (celebrating || dead || advancing || mode !== 'play' || !state.won) return
    if (state.popped < state.target.goal) return
    celebrating = true
    ready = false
    cancelAnimationFrame(raf)
    const token = roundToken
    const stars = starsFor(state)
    const finished = state.level
    if (savedToken !== token) {
      savedToken = token
      const before = progress.unlocked
      progress = api.saveMonkeyWin(finished, stars)
      justUnlocked = progress.unlocked > before ? progress.unlocked : null
    }
    api.play('cheer')
    const upcoming = finished < LEVEL_COUNT ? makeTarget(finished + 1, Math.random) : null
    const preview = upcoming ? previewMarkup(upcoming) : ''
    if (upcoming) api.say(promptLine(upcoming))
    window.clearTimeout(winTimer)
    winTimer = window.setTimeout(() => {
      if (!dead && roundToken === token && mode === 'play') {
        api.onWin({
          stars,
          next: true,
          previewHtml: preview,
          sticker: finished !== 12,
        })
      }
    }, 420)
  }

  const sparkle = (combo: number, x: number, y: number) => {
    if (combo < 3) return
    api.play('chime')
    api.particles.burst(x, y, '#ffd24a', 6 + combo, true)
  }

  const flyCandy = (color: BalloonColor, cx: number, cy: number) => {
    if (!root || !field) return
    const box = root.getBoundingClientRect()
    const fall = document.createElement('span')
    fall.className = 'string-fall'
    fall.innerHTML = `<svg viewBox="0 0 40 70" aria-hidden="true"><path d="M20 4 C 20 24, 34 30, 12 48 C 4 58, 28 64, 20 68" fill="none" stroke="#6a4632" stroke-width="3" stroke-linecap="round"/></svg>`
    fall.style.left = `${cx - box.left - 12}px`
    fall.style.top = `${cy - box.top}px`
    const candy = document.createElement('span')
    candy.className = 'candy-fly'
    candy.style.background = COLOR_HEX[color]
    candy.style.left = `${cx - box.left - 16}px`
    candy.style.top = `${cy - box.top - 16}px`
    const jar = meter?.getBoundingClientRect()
    if (jar) {
      candy.style.setProperty('--dx', `${jar.left + jar.width / 2 - cx}px`)
      candy.style.setProperty('--dy', `${jar.bottom - 28 - cy}px`)
    }
    root.append(fall, candy)
    trackFx(fall, 900)
    trackFx(candy, 760)
  }

  const onPop = (id: number, button: HTMLButtonElement) => {
    if (dead || celebrating || advancing || !ready || mode !== 'play') return
    const now = performance.now()
    if ((recentTap.get(id) ?? 0) > now - 300) return
    recentTap.set(id, now)
    const popped = popBalloon(state, id)
    if (popped.result.type === 'none') return
    state = popped.result.type === 'correct' ? ensureAnchor(popped.state) : popped.state
    const rect = button.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const result = popped.result
    if (result.type === 'wrong') {
      api.play('boop')
      buzz(12)
      pose('hmm')
      button.classList.remove('wobble')
      void button.offsetWidth
      button.classList.add('wobble')
      window.clearTimeout(Number(button.dataset.wobbleTimer || 0))
      button.dataset.wobbleTimer = String(
        window.setTimeout(() => {
          button.classList.remove('wobble')
        }, 560),
      )
      if (result.retry) {
        api.speak('monkeyRetry')
        window.clearTimeout(retryTimer)
        const same = state.target
        retryTimer = window.setTimeout(() => {
          if (!dead) startLevel(state.level, same)
        }, 700)
      } else {
        api.say('Hmm, find this one!')
      }
    }
    if (result.type === 'correct') {
      const streak = result.combo
      api.play('pop', 1 + Math.min(5, streak - 1) * 0.08)
      api.play(streak >= 3 ? 'special' : 'happy')
      buzz(streak >= 3 ? [14, 28, 18] : 16)
      root?.classList.remove('bump')
      void root?.offsetWidth
      root?.classList.add('bump')
      window.setTimeout(() => root?.classList.remove('bump'), 240)
      lastCorrect = performance.now()
      pose('happy')
      if (streak >= 3) api.particles.confetti(api.reducedMotion(), false)
      if (field) {
        const ghost = button.cloneNode(true) as HTMLElement
        ghost.classList.add('squashing')
        const host = field.getBoundingClientRect()
        ghost.style.position = 'absolute'
        ghost.style.left = `${rect.left - host.left}px`
        ghost.style.top = `${rect.top - host.top}px`
        ghost.style.pointerEvents = 'none'
        field.append(ghost)
        window.setTimeout(() => ghost.remove(), 180)
      }
      const color = (button.dataset.color as BalloonColor) || 'yellow'
      caught.push(color)
      flyCandy(color, cx, cy)
      api.particles.burst(cx, cy, button.style.color || '#ffd24a', streak >= 3 ? 36 : 26, false)
      if (result.treat === 'gold') {
        api.play('gold')
        if (state.level !== 12) api.awardSticker()
        api.particles.burst(cx, cy, '#ffd24a', 18, true)
      } else if (result.treat === 'confetti') api.particles.confetti(api.reducedMotion())
      else if (result.treat === 'bird') launchBird(cx, cy)
      sparkle(result.combo, cx, cy)
      if (result.done) win()
    }
    if (result.type === 'wrong') badge?.classList.add('remind')
    if (result.type === 'boss') {
      api.play('pop', 1 + Math.min(5, result.taps) * 0.08)
      api.play('happy')
      buzz(16)
      pose('happy')
      lastCorrect = performance.now()
      caught.push((button.dataset.color as BalloonColor) || state.target.color || 'yellow')
      flyCandy((button.dataset.color as BalloonColor) || 'yellow', cx, cy)
      api.particles.burst(cx, cy, button.style.color || '#ffd24a', 16, false)
      button.classList.remove('boss-hit')
      void button.offsetWidth
      button.classList.add('boss-hit')
      if (result.done) {
        api.particles.confetti(api.reducedMotion())
        win()
      }
    }
    paintChrome()
    sync()
  }

  const applyScene = (scene: SceneId) => {
    const screen = root?.closest<HTMLElement>('.play-screen')
    if (!screen) return
    const art = sceneArt(scene)
    screen.dataset.scene = scene
    screen.style.setProperty('--scene', `url("${art.portrait}")`)
    screen.style.setProperty('--scene-land', `url("${art.land}")`)
  }

  const renderMap = () => {
    if (!root) return
    mode = 'map'
    cancelAnimationFrame(raf)
    nodes.clear()
    field = null
    meter = null
    badge = null
    mascot = null
    progress = api.loadMonkey()
    root.className = 'monkey-game'
    root.dataset.mode = 'map'
    root.replaceChildren()
    const map = document.createElement('div')
    map.className = 'level-map'
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const locked = n > progress.unlocked
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'level-node'
      button.dataset.level = String(n)
      const color = COLORS[(n - 1) % COLORS.length] ?? 'yellow'
      button.style.color = COLOR_HEX[color]
      if (locked) button.classList.add('locked')
      if ((progress.stars[n - 1] ?? 0) > 0) button.classList.add('done')
      if (n === progress.unlocked) button.classList.add('current')
      if (n === justUnlocked) button.classList.add('just-unlocked')
      button.disabled = locked
      button.setAttribute('aria-label', locked ? `Level ${n}, locked` : `Level ${n}`)
      const scene = sceneFor(n)
      button.dataset.scene = scene
      const done = (progress.stars[n - 1] ?? 0) > 0
      const mark = locked
        ? `<span class="lock">${iconLock}</span>`
        : done
          ? `<span class="node-done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`
          : ''
      button.innerHTML = `<span class="node-icon">${challengeIcon(n)}</span><span class="node-num">${n}</span>${mark}`
      if (!locked) {
        button.addEventListener('click', () => {
          api.play('ui')
          startLevel(n)
        })
      }
      map.append(button)
    }
    root.append(map)
  }

  const renderPlay = () => {
    if (!root) return
    mode = 'play'
    nodes.clear()
    root.className = 'monkey-game'
    root.replaceChildren()
    field = document.createElement('div')
    field.className = 'field'
    const scene = state.target.scene ?? sceneFor(state.level)
    field.innerHTML = `<div class="ambience ambience-${scene}" aria-hidden="true"><i></i><i></i><i></i><i></i></div>${specFor(state.level).obstacle ? '<div class="sky-cloud" aria-hidden="true"></div>' : ''}`
    const hold = document.createElement('button')
    hold.type = 'button'
    badge = hold
    badge.className = 'hold target-badge'
    badge.innerHTML = `<span class="perch" aria-hidden="true"></span><span class="mascot-pose"><span class="leash" aria-hidden="true"></span><img class="buddy" alt="" src="${poseReady?.src || monkeyRaise}" /><span class="held"><span class="halo" aria-hidden="true"></span><span class="example"></span><span class="gift-tag" hidden></span><span class="pips" hidden><i></i><i></i><i></i></span></span></span>`
    mascot = badge.querySelector('img')
    if (mascot) mascot.dataset.stay = 'monkey'
    badge.addEventListener('click', () => {
      api.play('ui')
      api.say(promptLine(state.target))
      badge?.classList.add('remind')
      window.setTimeout(() => badge?.classList.remove('remind'), 600)
    })
    meter = document.createElement('div')
    meter.className = 'jar meter'
    meter.setAttribute('aria-hidden', 'true')
    meter.innerHTML = `<svg class="jar-art" viewBox="0 0 200 186" aria-hidden="true"><defs><linearGradient id="jarWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".55" stop-color="#e0a04a"/><stop offset="1" stop-color="#c4843a"/></linearGradient><linearGradient id="jarGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".18" stop-color="#d7eef8" stop-opacity=".55"/><stop offset=".72" stop-color="#c5e4f4" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity=".85"/></linearGradient></defs><rect x="30" y="54" width="140" height="120" rx="44" fill="url(#jarGlass)" stroke="#fff" stroke-width="5"/><rect x="30" y="54" width="140" height="120" rx="44" fill="none" stroke="#7eb4cc" stroke-width="2"/><rect x="68" y="48" width="64" height="18" rx="4" fill="#f4fbfe"/><rect x="62" y="30" width="76" height="28" rx="8" fill="url(#jarWood)"/><rect x="84" y="14" width="32" height="20" rx="8" fill="#d0893a"/><rect x="56" y="114" width="88" height="3" rx="1.5" fill="#fff" opacity=".7"/><circle class="jar-starter" cx="78" cy="150" r="11" fill="#ff5a6a"/><circle class="jar-starter" cx="102" cy="144" r="13" fill="#ffd23a"/><circle class="jar-starter" cx="126" cy="150" r="11" fill="#3dce5a"/></svg><div class="jar-glass"></div><svg class="jar-glint" viewBox="0 0 200 186" aria-hidden="true"><rect x="44" y="74" width="12" height="58" rx="6" fill="#fff" opacity=".55"/></svg>`
    const mapButton = document.createElement('button')
    mapButton.type = 'button'
    mapButton.className = 'icon-btn open-map'
    mapButton.setAttribute('aria-label', 'Levels')
    mapButton.innerHTML = iconLevels
    mapButton.addEventListener('click', () => {
      if (celebrating || advancing) return
      api.play('ui')
      window.clearTimeout(retryTimer)
      window.clearTimeout(introTimer)
      window.clearTimeout(winTimer)
      renderMap()
    })
    root.dataset.level = String(state.level)
    root.dataset.scene = state.target.scene ?? sceneFor(state.level)
    root.dataset.round = String(roundToken)
    root.dataset.mode = 'play'
    applyScene(state.target.scene ?? sceneFor(state.level))
    root.append(field, badge, meter, mapButton)
    paintChrome()
  }

  const beginPlay = () => {
    if (!root || !field) return
    ready = true
    lastCorrect = performance.now()
    lastSpoken = performance.now()
    last = performance.now()
    api.say(promptLine(state.target))
    sync()
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(frame)
  }


  const startLevel = (next: number, keep?: Target) => {
    if (dead) return
    window.clearTimeout(retryTimer)
    window.clearTimeout(introTimer)
    window.clearTimeout(winTimer)
    cancelAnimationFrame(raf)
    loop += 1
    roundToken += 1
    celebrating = false
    advancing = false
    ready = false
    shownFilled = 0
    recentTap.clear()
    lastCorrect = performance.now()
    level = next
    let forced: Target | undefined
    try {
      const raw = localStorage.getItem('tinyzoo.forceTarget')
      if (raw) forced = JSON.parse(raw) as Target
    } catch {
      forced = undefined
    }
    state = seedFlight(createRound(next, Math.random, keep ?? forced))
    justUnlocked = null
    caught = []
    renderPlay()
    beginPlay()
  }

  const frame = (now: number) => {
    const generation = loop
    if (dead || generation !== loop || mode !== 'play' || celebrating || !ready) return
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    const speed = api.reducedMotion() ? 0.65 : 1
    const beforeBoss = state.boss
    const beforeFarewell = state.farewells ?? 0
    const band = field ? playBand() : null
    const lanes = band
      ? Math.max(3, Math.min(laneCountFor(band.width), Math.floor((band.width - 24) / (band.size * 1.15)) || 3))
      : 3
    state = ensureDecoy(ensureAnchor(tick(state, dt * speed, Math.random, lanes)))
    if (generation !== loop || mode !== 'play') return
    if ((state.farewells ?? 0) > beforeFarewell) {
      bye()
      if (now - lastSpoken > 1400) {
        lastSpoken = now
        api.say('Bye, balloon!')
      }
    }
    if (state.boss && !beforeBoss) paintChrome()
    sweepFx()
    sync()
    if (generation !== loop) return
    raf = requestAnimationFrame(frame)
  }

  return {
    mount(stage) {
      root = document.createElement('div')
      stage.append(root)
      startLevel(progress.unlocked)
    },
    unmount() {
      dead = true
      window.clearTimeout(retryTimer)
      window.clearTimeout(introTimer)
      window.clearTimeout(winTimer)
      cancelAnimationFrame(raf)
      nodes.clear()
      root?.remove()
      root = null
    },
    hintEl() {
      return null
    },
    onNext() {
      if (dead || advancing) return
      advancing = true
      celebrating = false
      ready = false
      window.clearTimeout(winTimer)
      cancelAnimationFrame(raf)
      renderMap()
      advancing = false
    },
    replay() {
      if (dead) return
      startLevel(level, state.target)
    },
  }
}

const COLOR_HEX: Record<BalloonColor, string> = {
  red: '#ff4b5c',
  blue: '#3aa0ff',
  yellow: '#ffd23a',
  green: '#3dce5a',
  orange: '#ff8a2a',
  purple: '#b06bff',
}

/** Caught sweets sit in rows inside the glass and stop near 80% full. */
function pileCandies(glass: HTMLElement, colors: BalloonColor[], goal: number, fresh: boolean) {
  glass.replaceChildren()
  const box = glass.getBoundingClientRect()
  if (box.width < 8 || box.height < 8 || colors.length === 0) return
  const count = colors.length
  const fraction = Math.min(1, count / Math.max(1, goal))
  const targetH = box.height * 0.8 * fraction
  let cols = Math.min(count, Math.max(1, Math.round(Math.sqrt(count))))
  let rows = Math.ceil(count / cols)
  let size = Math.min((box.width * 0.92) / cols, targetH / rows)
  if (size < 7 && cols < count) {
    cols = Math.min(count, cols + 2)
    rows = Math.ceil(count / cols)
    size = Math.min((box.width * 0.92) / cols, (box.height * 0.8) / rows)
  }
  size = Math.max(6, size)
  const gap = Math.min(2, size * 0.08)
  let index = 0
  for (let row = 0; row < rows; row++) {
    const n = Math.min(cols, count - index)
    const rowW = n * size + (n - 1) * gap
    const x0 = (box.width - rowW) / 2
    const y = box.height - (row + 1) * size - row * gap
    for (let column = 0; column < n; column++) {
      const candy = document.createElement('i')
      const color = colors[index] ?? 'yellow'
      candy.className = `candy${fresh && index === count - 1 ? ' fill' : ''}`
      candy.style.backgroundColor = COLOR_HEX[color]
      candy.style.width = `${size}px`
      candy.style.height = `${size}px`
      candy.style.left = `${x0 + column * (size + gap)}px`
      candy.style.top = `${Math.max(0, y)}px`
      glass.append(candy)
      index += 1
    }
  }
}

function bodySize(width: number, height: number, freeW: number): number {
  const short = Math.min(width, height)
  const landscape = width > height * 1.05
  const fromShort = short * (landscape ? 0.14 : 0.22)
  const fromArea = Math.sqrt(Math.max(1, width * height)) * (landscape ? 0.042 : 0.055)
  let size = fromShort * 0.9 + fromArea * 0.1
  size = Math.min(size, freeW * 0.8, height * (landscape ? 0.24 : 0.22))
  return Math.max(68, size)
}

function balloonBody(shape: BalloonShape): string {
  if (shape === 'heart') return 'M40 62C16 46 8 30 16 18c8-12 20-8 24 4 4-12 16-16 24-4 8 12 0 28-24 44z'
  if (shape === 'star') return 'M40 6l8.5 18 20 2.2-15 13.2 4.6 19.4L40 48.2 21.9 58.8l4.6-19.4L11.5 26.2 31.5 24z'
  if (shape === 'moon') return 'M18 36c0-16 12-28 28-28 6 0 11 1.4 15 4-12 5-19 16-19 28s7 23 19 28c-4 2.6-9 4-15 4-16 0-28-12-28-36z'
  if (shape === 'triangle') return 'M40 8 74 66H6z'
  return ''
}

/** Glossy balloon, tapered to a knot, with a soft curved string and no outline. */
function balloonSvg(shape: BalloonShape, options?: { rainbow?: boolean; clip?: string }): string {
  const clip = options?.clip ?? `c${shape}`
  const round = shape === 'circle'
  const body = round
    ? 'M50 4C78 4 94 32 94 62C94 98 72 116 50 124C28 116 6 98 6 62C6 32 22 4 50 4Z'
    : balloonBody(shape)
  const bands = options?.rainbow
    ? `<g clip-path="url(#${clip})">
        <rect x="0" y="10" width="100" height="18" fill="#ff5a6a"/>
        <rect x="0" y="28" width="100" height="18" fill="#ff8a2a"/>
        <rect x="0" y="46" width="100" height="18" fill="#ffe14a"/>
        <rect x="0" y="64" width="100" height="18" fill="#3dce5a"/>
        <rect x="0" y="82" width="100" height="18" fill="#3aa0ff"/>
        <rect x="0" y="100" width="100" height="30" fill="#b06bff"/>
      </g>`
    : `<path d="${body}" fill="currentColor" clip-rule="evenodd"/>`
  const view = round ? '0 0 100 156' : '0 0 80 118'
  const string = round
    ? 'M50 126 Q 62 142 44 154'
    : 'M40 72 Q 50 92 34 110'
  const knot = round ? 'M44 118 L50 130 L56 118 Z' : 'M35 68 L40 78 L45 68 Z'
  const shine = round
    ? `<ellipse cx="34" cy="40" rx="14" ry="22" fill="url(#${clip}h)" transform="rotate(-18 34 40)"/>`
    : `<ellipse cx="30" cy="28" rx="10" ry="14" fill="url(#${clip}h)" transform="rotate(-18 30 28)"/>`
  return `<svg viewBox="${view}" overflow="visible" aria-hidden="true">
    <defs>
      <clipPath id="${clip}"><path d="${body}" clip-rule="evenodd"/></clipPath>
      <linearGradient id="${clip}s" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".5"/>
        <stop offset=".4" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".18"/>
      </linearGradient>
      <radialGradient id="${clip}h" cx="30%" cy="28%" r="46%">
        <stop offset="0" stop-color="#fff" stop-opacity=".95"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <path class="twine" d="${string}" fill="none" stroke="#8a6244" stroke-width="2.2" stroke-linecap="round"/>
    ${bands}
    <path d="${body}" fill="url(#${clip}s)" clip-rule="evenodd"/>
    ${shine}
    <path d="${knot}" fill="#c4843a"/>
  </svg>`
}

function challengeIcon(level: number): string {
  const svg = (body: string) => `<svg viewBox="0 0 80 80" aria-hidden="true">${body}</svg>`
  const shine = `<ellipse cx="30" cy="28" rx="8" ry="12" fill="#fff" opacity=".55" transform="rotate(-18 30 28)"/>`
  if (level === 1) {
    return svg(`<defs><clipPath id="ch1"><circle cx="40" cy="36" r="24"/></clipPath></defs>
      <g clip-path="url(#ch1)">
        <rect x="10" y="12" width="60" height="10" fill="#ff5a6a"/>
        <rect x="10" y="22" width="60" height="10" fill="#ff8a2a"/>
        <rect x="10" y="32" width="60" height="10" fill="#ffe14a"/>
        <rect x="10" y="42" width="60" height="10" fill="#3dce5a"/>
        <rect x="10" y="52" width="60" height="14" fill="#3aa0ff"/>
      </g>
      <circle cx="40" cy="36" r="24" fill="none"/>${shine}
      <path d="M34 58h12l-2 8h-8z" fill="#c4843a"/>`)
  }
  if (level === 2) return svg(`<circle cx="40" cy="40" r="26" fill="#ff4b5c"/>${shine}`)
  if (level === 3) return svg(`<path d="M40 8l8 18 20 2-15 13 5 19L40 50 22 60l5-19L12 28l20-2z" fill="#3aa0ff"/>`)
  if (level === 4) return svg(`<path d="M40 68C18 52 8 40 14 26c6-12 18-10 26 2 8-12 20-14 26-2 6 14-4 26-26 42z" fill="#b06bff"/>`)
  if (level === 5) return svg(`<circle cx="28" cy="46" r="16" fill="#3aa0ff"/><circle cx="54" cy="30" r="10" fill="#ff8a2a"/>`)
  if (level === 6) {
    return svg(`<rect x="16" y="28" width="48" height="36" rx="6" fill="#fffdf8" stroke="#e2556a" stroke-width="4"/>
      <path d="M40 28v36M16 44h48" stroke="#e2556a" stroke-width="4"/>
      <path d="M28 28c0-8 24-8 24 0" fill="none" stroke="#e2556a" stroke-width="4"/>`)
  }
  if (level === 7) return svg(`<circle cx="22" cy="40" r="10" fill="#6a4632"/><circle cx="40" cy="40" r="10" fill="#6a4632"/><circle cx="58" cy="40" r="10" fill="#6a4632"/>`)
  if (level === 8) {
    return svg(`<circle cx="40" cy="38" r="24" fill="#ffe14a"/>
      <path d="M40 18l4 9 10 1-7 6 2 10-9-5-9 5 2-10-7-6 10-1z" fill="#fff6b0"/>
      <path d="M34 60h12l-2 8h-8z" fill="#c4843a"/>`)
  }
  if (level === 9) {
    return svg(`<ellipse cx="32" cy="46" rx="16" ry="12" fill="#fff"/>
      <ellipse cx="48" cy="42" rx="18" ry="14" fill="#fff"/>
      <ellipse cx="58" cy="50" rx="12" ry="9" fill="#fff"/>`)
  }
  if (level === 10) {
    return svg(`<circle cx="46" cy="36" r="14" fill="#3aa0ff"/>
      <path d="M40 58h10l-2 6h-6z" fill="#c4843a"/>
      <path d="M18 28h16M14 40h18M18 52h14" stroke="#6a4632" stroke-width="3" stroke-linecap="round"/>`)
  }
  if (level === 11) {
    return svg(`<path d="M46 62C30 50 22 42 26 32c4-8 12-6 18 2 6-8 14-10 18-2 4 10-4 18-16 30z" fill="#ff4b5c"/>
      <path d="M14 24h16M10 36h18M14 48h14" stroke="#6a4632" stroke-width="3" stroke-linecap="round"/>`)
  }
  return svg(`<circle cx="40" cy="36" r="22" fill="#ffe14a"/>
    <path d="M24 22h8l4-8 4 8h8l-6 6 2 8-8-4-8 4 2-8z" fill="#fff6b0"/>
    <rect x="30" y="52" width="20" height="14" rx="3" fill="#fffdf8" stroke="#e2556a" stroke-width="3"/>
    <path d="M40 52v14M30 58h20" stroke="#e2556a" stroke-width="2"/>`)
}

function sceneArt(scene: SceneId): { portrait: string; land: string } {
  if (scene === 'beach') return { portrait: SCENE_SRC.beach, land: SCENE_SRC.beachLand }
  if (scene === 'night') return { portrait: SCENE_SRC.night, land: SCENE_SRC.nightLand }
  if (scene === 'snow') return { portrait: SCENE_SRC.snow, land: SCENE_SRC.snowLand }
  if (scene === 'candy') return { portrait: SCENE_SRC.candy, land: SCENE_SRC.candyLand }
  return { portrait: SCENE_SRC.monkey, land: SCENE_SRC.monkeyLand }
}

function paintHold(el: HTMLElement, target: Target) {
  el.setAttribute('aria-label', 'The balloon to pop')
  el.dataset.rule = target.mode
  el.dataset.color = target.color ?? ''
  el.dataset.shape = target.shape ?? ''
  el.dataset.size = target.size ?? ''
  el.dataset.gift = target.gift ? 'yes' : 'no'
  el.dataset.pips = target.mode === 'count' ? String(target.goal) : ''
  el.dataset.gold = target.goldRule && target.goldRule !== 'off' ? 'yes' : 'no'
  el.dataset.scene = target.scene ?? ''
  const example = el.querySelector<HTMLElement>('.example')
  const held = el.querySelector<HTMLElement>('.held')
  if (!example || !held) return
  const rainbow = target.mode === 'any'
  const shape = target.mode === 'shape' || target.mode === 'both' ? target.shape ?? 'heart' : 'circle'
  const color = target.color ?? SHAPE_INK
  example.style.color = rainbow ? '#ff4b5c' : target.goldRule === 'required' ? '#ffe14a' : COLOR_HEX[color]
  example.innerHTML = balloonSvg(shape, { rainbow, clip: 'holdclip' })
  held.classList.toggle('gold', target.goldRule === 'bonus' || target.goldRule === 'required')
  const gift = held.querySelector<HTMLElement>('.gift-tag')
  if (gift) gift.hidden = !target.gift
  const pips = held.querySelector<HTMLElement>('.pips')
  if (pips) pips.hidden = target.mode !== 'count'
}

function previewMarkup(target: Target): string {
  const rainbow = target.mode === 'any'
  const shape = target.mode === 'shape' || target.mode === 'both' ? target.shape ?? 'heart' : 'circle'
  const color = rainbow ? '#ff4b5c' : target.goldRule === 'required' ? '#ffe14a' : COLOR_HEX[target.color ?? SHAPE_INK]
  const scale = target.size === 'small' ? 0.62 : target.size === 'big' || target.mode === 'finale' ? 1.15 : 1
  return [0, 1, 2]
    .map(
      (index) =>
        `<span class="preview-balloon" style="color:${color};transform:scale(${scale})">${balloonSvg(shape, { rainbow, clip: `preview${index}` })}</span>`,
    )
    .join('')
}

function paintBalloon(button: HTMLButtonElement, balloon: Balloon, shimmer = false) {
  const color: BalloonColor = balloon.color
  const shape: BalloonShape = balloon.shape
  button.dataset.color = balloon.color
  button.dataset.shape = shape
  button.dataset.treat = balloon.treat
  button.dataset.size = balloon.sizeTag ?? 'normal'
  button.dataset.gift = balloon.gift ? 'yes' : 'no'
  button.dataset.match = shimmer ? 'yes' : 'no'
  button.className = `balloon shape-${shape}${balloon.treat === 'none' ? '' : ` treat-${balloon.treat}`}${balloon.gift ? ' has-gift' : ''}${balloon.boss ? ' boss' : ''}${shimmer ? ' shimmer' : ''}`
  button.style.color = COLOR_HEX[color]
  button.setAttribute(
    'aria-label',
    balloon.boss ? 'Big balloon' : balloon.treat === 'gold' ? 'Golden balloon' : `${balloon.color} ${shape}`,
  )
  const face = button.querySelector('.balloon-face')
  if (face) {
    face.innerHTML = balloonSvg(shape, { clip: `b${balloon.id}` })
    if (balloon.gift || balloon.boss) {
      const gift = document.createElement('i')
      gift.className = 'gift-tag'
      face.append(gift)
    }
    if (balloon.treat === 'gold' || balloon.boss) {
      const spark = document.createElement('i')
      spark.className = 'sparkles'
      face.append(spark)
    }
  }
}
