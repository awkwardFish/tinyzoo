import { CHARACTER_SRC } from '../../assets/characters.ts'
import { iconBanana, iconBird, iconHand, iconLock, iconStar } from '../../ui/icons.ts'
import type { GameApi, RunningGame } from '../types.ts'
import {
  BOSS_TAPS,
  COLORS,
  LEVEL_COUNT,
  MAX_STRIKES,
  SHAPE_INK,
  SHAPES,
  createRound,
  hintId,
  laneCountFor,
  matches,
  oopsLine,
  popBalloon,
  promptLine,
  shouldHint,
  themeLine,
  specFor,
  starsFor,
  tick,
  type Balloon,
  type BalloonColor,
  type BalloonShape,
  type RoundState,
  type Target,
} from './logic.ts'
import type { MonkeyProgress } from './progress.ts'

const SPOTS: ReadonlyArray<readonly [number, number]> = [
  [50, 86],
  [30, 71],
  [70, 57],
  [32, 43],
  [68, 29],
  [48, 14],
]

const iconLevels = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="16" cy="46" r="7" fill="#ff8a2a"/><circle cx="32" cy="30" r="7" fill="#3aa0ff"/><circle cx="48" cy="16" r="7" fill="#ffd23a"/><path d="M21 42c7-6 8-8 14-14s8-8 16-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`

export function createMonkeyGame(api: GameApi): RunningGame {
  let progress: MonkeyProgress = api.loadMonkey()
  let level = progress.unlocked
  let state: RoundState = createRound(level, Math.random)
  let mode: 'map' | 'play' = 'play'
  let justUnlocked: number | null = null
  let root: HTMLElement | null = null
  let field: HTMLElement | null = null
  let meter: HTMLElement | null = null
  let badge: HTMLElement | null = null
  let strikesEl: HTMLElement | null = null
  let mascot: HTMLImageElement | null = null
  const nodes = new Map<number, HTMLDivElement>()
  let raf = 0
  let last = 0
  let dead = false
  let celebrating = false
  let ready = false
  let retryTimer = 0
  let introTimer = 0
  let winTimer = 0
  let unlockTimer = 0
  let roundToken = 0
  let savedToken = -1
  let advancing = false
  let loop = 0
  let lastCorrect = 0
  let lastSpoken = 0
  let shownFilled = 0
  let hintLock: number | null = null
  const recentTap = new Map<number, number>()

  const lockedHint = (): number | null => {
    if (!shouldHint(state.level, performance.now() - lastCorrect)) {
      hintLock = null
      return null
    }
    const still = state.balloons.find(
      (item) =>
        item.id === hintLock &&
        item.alive &&
        !item.boss &&
        matches(item, state.target) &&
        item.y > 0.12 &&
        item.y < 0.9,
    )
    if (still) return still.id
    hintLock = hintId(state)
    return hintLock
  }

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

  const lookAt = (x: number) => {
    if (!mascot) return
    const box = mascot.getBoundingClientRect()
    const toward = x < box.left + box.width / 2 ? 'look-left' : 'look-right'
    mascot.classList.remove('look-left', 'look-right', 'shrug')
    mascot.classList.add(toward)
  }

  const cheer = () => {
    if (!mascot) return
    mascot.classList.remove('cheer')
    void mascot.offsetWidth
    mascot.classList.add('cheer')
  }

  const shake = () => {
    if (!mascot) return
    mascot.classList.remove('shake', 'shrug')
    void mascot.offsetWidth
    mascot.classList.add('shrug')
  }

  const paintChrome = () => {
    if (!meter || !badge || !strikesEl) return
    const bossBalloon = state.balloons.find((balloon) => balloon.boss)
    const bossPhase = state.boss || Boolean(bossBalloon)
    const total = bossPhase ? BOSS_TAPS : state.target.goal
    const filled = bossBalloon ? bossBalloon.taps : bossPhase ? 0 : state.popped
    meter.dataset.filled = String(filled)
    meter.dataset.goal = String(total)
    const justFilled = filled > shownFilled
    meter.replaceChildren()
    for (let i = 0; i < total; i++) {
      const pip = document.createElement('span')
      pip.className = i < filled ? `pip on${justFilled && i === filled - 1 ? ' fill' : ''}` : 'pip'
      pip.innerHTML = iconBanana()
      meter.append(pip)
    }
    shownFilled = filled
    if (bossPhase) {
      badge.hidden = true
      badge.replaceChildren()
    } else {
      badge.hidden = false
      paintBadge(badge, state.target)
    }
    const spec = specFor(state.level)
    strikesEl.hidden = !spec.strikes || bossPhase
    strikesEl.replaceChildren()
    if (spec.strikes && !bossPhase) {
      const left = MAX_STRIKES - state.strikes
      for (let i = 0; i < left; i++) {
        const banana = document.createElement('span')
        banana.className = 'strike-banana'
        banana.innerHTML = iconBanana()
        strikesEl.append(banana)
      }
    }
  }

  const dropBanana = () => {
    if (!root || !strikesEl) return
    const row = Array.from(strikesEl.querySelectorAll<HTMLElement>('.strike-banana:not(.gone)'))
    const lost = row[row.length - 1]
    if (!lost) return
    const from = lost.getBoundingClientRect()
    const box = root.getBoundingClientRect()
    const ghost = document.createElement('span')
    ghost.className = 'banana-fall'
    ghost.innerHTML = iconBanana()
    ghost.style.left = `${from.left - box.left}px`
    ghost.style.top = `${from.top - box.top}px`
    root.append(ghost)
    trackFx(ghost, 700)
  }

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

  const tossBanana = (x: number, y: number) => {
    if (!root) return
    const treat = document.createElement('span')
    treat.className = 'toss-banana'
    treat.innerHTML = iconBanana()
    const box = root.getBoundingClientRect()
    treat.style.left = `${x - box.left}px`
    treat.style.top = `${y - box.top}px`
    root.append(treat)
    trackFx(treat, 800)
    cheer()
  }

  const sync = () => {
    if (!field || mode !== 'play') return
    const width = field.clientWidth
    const height = field.clientHeight
    const seen = new Set<number>()
    const shown: number[] = []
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
        const face = document.createElement('span')
        face.className = 'balloon-face'
        button.append(face)
        button.addEventListener('pointerdown', (event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return
          event.preventDefault()
          event.stopPropagation()
          onPop(balloon.id, button)
        })
        const string = document.createElement('span')
        string.className = 'string'
        const nope = document.createElement('span')
        nope.className = 'nope'
        nope.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 18l28 28M46 18 18 46" fill="none" stroke="#8a6244" stroke-width="8" stroke-linecap="round"/></svg>`
        button.append(string, nope)
        paintBalloon(button, balloon, state.level <= 2 && matches(balloon, state.target))
        pos.append(button)
        field.append(pos)
        nodes.set(balloon.id, pos)
      }
      const button = pos.querySelector('button')
      const sway = api.reducedMotion() ? 0 : Math.sin(balloon.phase * 1.6) * balloon.sway * width
      const x = balloon.x * width + sway
      const y = balloon.y * height
      pos.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
      const short = Math.min(width, height)
      const painted = Math.max(110, Math.min(200, short * 0.24))
      if (button) {
        const graphic = balloon.boss
          ? Math.min(short * 0.62, painted * 1.65, Math.max(96, height - 28))
          : Math.max(110, Math.min(200, painted * balloon.scale))
        const room = Math.max(graphic, height * 0.42)
        const size = Math.min((graphic / 0.9) * 1.2, room)
        button.style.width = `${size}px`
        button.style.height = `${size}px`
        const match = balloon.boss || matches(balloon, state.target)
        button.dataset.match = match ? 'yes' : 'no'
        button.dataset.hint = 'no'
        pos.style.zIndex = '6'
        const inField = y - size / 2 >= 1 && y + size / 2 <= height - 1
        button.hidden = !inField
        pos.hidden = !inField
        if (inField) shown.push(balloon.id)
      }
    }
    const quiet = performance.now() - lastCorrect
    let hint: number | null = null
    if (ready && shouldHint(state.level, quiet)) {
      const locked = hintLock != null && shown.includes(hintLock) ? hintLock : null
      hint =
        locked ??
        shown.find((id) => {
          const item = state.balloons.find((balloon) => balloon.id === id)
          return Boolean(item && !item.boss && matches(item, state.target))
        }) ??
        null
      hintLock = hint
    } else {
      hintLock = null
    }
    if (hint != null) {
      const node = nodes.get(hint)
      const button = node?.querySelector('button')
      if (node && button) {
        button.dataset.hint = 'yes'
        node.style.zIndex = '8'
      }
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
    window.clearTimeout(winTimer)
    winTimer = window.setTimeout(() => {
      if (!dead && roundToken === token && mode === 'play') api.onWin({ stars, next: true, theme: themeLine(state.target) })
    }, 420)
  }

  const sparkle = (combo: number, x: number, y: number) => {
    if (combo < 3) return
    api.play('chime')
    api.particles.burst(x, y, '#ffd24a', 6 + combo, true)
  }

  const showCheck = (cx: number, cy: number) => {
    if (!root) return
    const box = root.getBoundingClientRect()
    const mark = document.createElement('span')
    mark.className = 'pop-check'
    mark.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#3dce5a"/><path d="M18 33l9 9 19-20" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    const left = Math.min(box.width - 96, Math.max(8, cx - box.left - 46))
    const top = Math.min(box.height - 140, Math.max(96, cy - box.top - 46))
    mark.style.left = `${left}px`
    mark.style.top = `${top}px`
    const plus = document.createElement('span')
    plus.className = 'plus-one fly-banana'
    plus.innerHTML = iconBanana()
    plus.style.left = `${left + 18}px`
    plus.style.top = `${top - 36}px`
    const meterBox = meter?.getBoundingClientRect()
    if (meterBox) {
      const plusX = box.left + left + 18
      const plusY = box.top + top - 36
      plus.style.setProperty('--dx', `${meterBox.left + meterBox.width / 2 - plusX}px`)
      plus.style.setProperty('--dy', `${meterBox.top + meterBox.height / 2 - plusY}px`)
    }
    root.append(mark, plus)
    trackFx(mark, 1000)
    trackFx(plus, 1000)
  }

  const onPop = (id: number, button: HTMLButtonElement) => {
    if (dead || celebrating || advancing || !ready || mode !== 'play') return
    const now = performance.now()
    if ((recentTap.get(id) ?? 0) > now - 650) return
    recentTap.set(id, now)
    const popped = popBalloon(state, id)
    if (popped.result.type === 'none') return
    state = popped.state
    const rect = button.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const result = popped.result
    if (result.type === 'wrong') {
      api.play('uhuh')
      shake()
      button.classList.remove('wobble')
      void button.offsetWidth
      button.classList.add('wobble')
      window.clearTimeout(Number(button.dataset.wobbleTimer || 0))
      button.dataset.wobbleTimer = String(
        window.setTimeout(() => {
          button.classList.remove('wobble')
        }, 480),
      )
      badge?.classList.add('remind')
      if (!result.gentle) dropBanana()
      if (result.retry) {
        api.speak('monkeyRetry')
        window.clearTimeout(retryTimer)
        const same = state.target
        retryTimer = window.setTimeout(() => {
          if (!dead) startLevel(state.level, same)
        }, 700)
      } else {
        api.say(oopsLine(state.target))
      }
    }
    if (result.type === 'correct') {
      api.play('pop', 1 + Math.min(5, result.combo - 1) * 0.08)
      api.play('happy')
      lastCorrect = performance.now()
      badge?.classList.remove('remind')
      lookAt(cx)
      cheer()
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
      showCheck(cx, cy)
      api.particles.burst(cx, cy, button.style.color || '#ffd24a', 18, false)
      if (result.treat === 'gold') {
        api.play('gold')
        api.awardSticker()
        api.particles.burst(cx, cy, '#ffd24a', 18, true)
      } else if (result.treat === 'confetti') api.particles.confetti(api.reducedMotion())
      else if (result.treat === 'bird') launchBird(cx, cy)
      else if (result.treat === 'banana') tossBanana(cx, cy)
      sparkle(result.combo, cx, cy)
      if (result.done) win()
    }
    if (result.type === 'wrong') lookAt(cx)
    if (result.type === 'boss') {
      api.play('pop', 1 + Math.min(5, result.taps) * 0.08)
      api.play('happy')
      lookAt(cx)
      lastCorrect = performance.now()
      cheer()
      showCheck(cx, cy)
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

  const renderMap = () => {
    if (!root) return
    mode = 'map'
    cancelAnimationFrame(raf)
    nodes.clear()
    field = null
    meter = null
    badge = null
    strikesEl = null
    mascot = null
    progress = api.loadMonkey()
    root.className = 'monkey-game'
    root.dataset.mode = 'map'
    root.replaceChildren()
    const map = document.createElement('div')
    map.className = 'level-map'
    map.innerHTML = `<svg class="map-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 86 C 24 80, 22 76, 30 71 S 78 64, 70 57 S 22 50, 32 43 S 78 36, 68 29 S 40 20, 48 14" fill="none" stroke="#fff6e4" stroke-width="2.4" stroke-linecap="round"/></svg>`
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const locked = n > progress.unlocked
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'level-node'
      button.dataset.level = String(n)
      const spot = SPOTS[n - 1] ?? [50, 50]
      button.style.left = `${spot[0]}%`
      button.style.top = `${spot[1]}%`
      const color = COLORS[(n - 1) % COLORS.length] ?? 'yellow'
      button.style.color = COLOR_HEX[color]
      if (locked) button.classList.add('locked')
      if ((progress.stars[n - 1] ?? 0) > 0) button.classList.add('done')
      if (n === progress.unlocked) button.classList.add('current')
      if (n === justUnlocked) button.classList.add('just-unlocked')
      button.disabled = locked
      button.setAttribute('aria-label', locked ? `Level ${n}, locked` : `Level ${n}`)
      const stars = progress.stars[n - 1] ?? 0
      const starRow = Array.from({ length: stars }, () => `<i class="on">${iconStar}</i>`).join('')
      button.innerHTML = `${nodeLesson(n)}${locked ? `<span class="lock">${iconLock}</span>` : ''}<span class="node-stars">${starRow}</span>`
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
    const top = document.createElement('div')
    top.className = 'monkey-top'
    const basket = document.createElement('div')
    basket.className = 'basket'
    basket.innerHTML = '<span class="basket-handle" aria-hidden="true"></span>'
    meter = document.createElement('div')
    meter.className = 'meter'
    meter.setAttribute('aria-hidden', 'true')
    basket.append(meter)
    badge = document.createElement('div')
    badge.className = 'target-badge'
    strikesEl = document.createElement('div')
    strikesEl.className = 'strikes'
    strikesEl.setAttribute('aria-hidden', 'true')
    const tools = document.createElement('div')
    tools.className = 'hud-tools'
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
    tools.append(strikesEl, mapButton)
    top.append(basket, badge, tools)
    field = document.createElement('div')
    field.className = 'field'
    const perch = document.createElement('div')
    perch.className = 'perch'
    const mascotWrap = document.createElement('div')
    mascotWrap.className = 'mascot-wrap'
    mascot = document.createElement('img')
    mascot.className = 'buddy'
    mascot.alt = ''
    mascot.src = CHARACTER_SRC.monkey
    const lids = document.createElement('span')
    lids.className = 'eyelids'
    lids.innerHTML = '<i></i><i></i>'
    mascotWrap.append(mascot, lids)
    perch.append(mascotWrap)
    root.dataset.level = String(state.level)
    root.dataset.mode = 'play'
    root.append(top, field, perch)
    paintChrome()
  }

  const showIntro = () => {
    if (!root || !field) return
    ready = false
    const token = roundToken
    const target = state.target
    const intro = document.createElement('div')
    intro.className = 'level-intro'
    intro.dataset.phase = 'ready'
    const stage = document.createElement('div')
    stage.className = 'demo-stage'
    const hand = document.createElement('div')
    hand.className = 'demo-hand'
    hand.innerHTML = iconHand
    const placeHand = (balloon: HTMLElement, tap = false) => {
      const host = intro.getBoundingClientRect()
      const box = balloon.getBoundingClientRect()
      hand.style.left = `${box.left - host.left + box.width * 0.35}px`
      hand.style.top = `${box.top - host.top + box.height * 0.2}px`
      hand.classList.toggle('tap', tap)
    }
    const goodColor = target.mode === 'shape' ? SHAPE_INK : target.color ?? 'orange'
    const goodShape = target.mode === 'shape' || target.mode === 'both' ? target.shape ?? 'heart' : 'circle'
    const good = demoBalloon(goodColor, goodShape, target.mode === 'shape')
    good.classList.add('balloon', 'demo-live', 'demo-good')
    good.dataset.match = 'yes'
    let bad: HTMLElement | null = null
    if (target.mode !== 'any') {
      if (target.mode === 'shape' && target.shape) bad = demoBalloon(SHAPE_INK, otherShape(target.shape))
      else if (target.mode === 'both' && target.color && target.shape) bad = demoBalloon(target.color, otherShape(target.shape))
      else bad = demoBalloon(otherColor(target.color ?? 'red'), 'circle')
      bad.classList.add('balloon', 'demo-live', 'demo-bad')
      bad.dataset.match = 'no'
      const nope = document.createElement('span')
      nope.className = 'nope'
      nope.innerHTML = introNope
      bad.append(nope)
    }
    stage.append(good)
    if (bad) stage.append(bad)
    intro.append(stage, hand)
    field.append(intro)
    api.say(promptLine(target))

    const steps: Array<[number, () => void]> = [
      [
        450,
        () => {
          intro.dataset.phase = 'show'
          placeHand(good)
        },
      ],
      [
        700,
        () => {
          intro.dataset.phase = 'pop'
          placeHand(good, true)
          good.classList.add('squashing')
          api.play('pop', 1)
          api.play('happy')
          cheer()
          const popped = good.getBoundingClientRect()
          showCheck(popped.left + popped.width / 2, popped.top + popped.height / 2)
        },
      ],
      [
        650,
        () => {
          good.remove()
          hand.classList.remove('tap')
        },
      ],
    ]
    if (bad) {
      const miss = bad
      steps.push(
        [
          350,
          () => {
            intro.dataset.phase = 'miss'
            placeHand(miss)
          },
        ],
        [
          550,
          () => {
            placeHand(miss, true)
            miss.classList.add('wobble')
            api.play('uhuh')
            shake()
          },
        ],
        [900, () => miss.remove()],
      )
    } else {
      steps.push([700, () => undefined])
    }
    steps.push([
      250,
      () => {
        if (dead || token !== roundToken || mode !== 'play') return
        intro.remove()
        sweepFx()
        ready = true
        lastCorrect = performance.now()
        lastSpoken = performance.now()
        last = performance.now()
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(frame)
      },
    ])
    let index = 0
    const run = () => {
      if (dead || token !== roundToken || mode !== 'play') return
      const step = steps[index]
      index += 1
      if (!step) return
      introTimer = window.setTimeout(() => {
        if (dead || token !== roundToken || mode !== 'play') return
        step[1]()
        run()
      }, step[0])
    }
    run()
  }

  const startLevel = (next: number, keep?: Target) => {
    if (dead) return
    window.clearTimeout(retryTimer)
    window.clearTimeout(introTimer)
    window.clearTimeout(winTimer)
    window.clearTimeout(unlockTimer)
    cancelAnimationFrame(raf)
    loop += 1
    roundToken += 1
    celebrating = false
    advancing = false
    ready = false
    shownFilled = 0
    recentTap.clear()
    lastCorrect = performance.now()
    hintLock = null
    level = next
    state = createRound(next, Math.random, keep)
    justUnlocked = null
    renderPlay()
    showIntro()
  }

  const showUnlock = (done: () => void) => {
    if (!root) {
      done()
      return
    }
    ready = false
    const veil = document.createElement('div')
    veil.className = 'unlock-veil'
    veil.innerHTML = `<div class="unlock-pop">${balloonSvg('circle')}</div>`
    root.append(veil)
    window.clearTimeout(unlockTimer)
    unlockTimer = window.setTimeout(() => {
      veil.remove()
      if (!dead) done()
    }, 700)
  }

  const frame = (now: number) => {
    const generation = loop
    if (dead || generation !== loop || mode !== 'play' || celebrating || !ready) return
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    const speed = api.reducedMotion() ? 0.65 : 1
    const beforeBoss = state.boss
    const lanes = field ? laneCountFor(field.clientWidth) : 3
    state = tick(state, dt * speed, Math.random, lanes)
    if (generation !== loop || mode !== 'play') return
    if (state.boss && !beforeBoss) paintChrome()
    sweepFx()
    if (!state.boss && now - lastCorrect > 4000) {
      badge?.classList.add('remind')
      const hint = lockedHint()
      if (hint != null && now - lastSpoken > 6000) {
        lastSpoken = now
        api.say(promptLine(state.target))
        const hinted = state.balloons.find((item) => item.id === hint)
        if (hinted && field) lookAt(hinted.x * field.clientWidth)
      }
    }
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
      window.clearTimeout(unlockTimer)
      cancelAnimationFrame(raf)
      nodes.clear()
      root?.remove()
      root = null
    },
    hintEl() {
      if (!root || celebrating || advancing || !ready) return null
      if (mode === 'map') return root.querySelector<HTMLElement>('.level-node.current')
      if (!shouldHint(state.level, performance.now() - lastCorrect)) return null
      const id = lockedHint()
      if (id == null) return null
      const balloon = state.balloons.find((item) => item.id === id)
      if (!balloon || (!balloon.boss && !matches(balloon, state.target))) return null
      const button = nodes.get(id)?.querySelector('button')
      if (!(button instanceof HTMLButtonElement) || !button.isConnected) return null
      return button
    },
    onNext() {
      if (dead || advancing) return
      advancing = true
      celebrating = false
      ready = false
      window.clearTimeout(winTimer)
      cancelAnimationFrame(raf)
      const nextLevel = state.level + 1
      showUnlock(() => {
        if (dead) return
        if (nextLevel > LEVEL_COUNT) {
          advancing = false
          renderMap()
          return
        }
        startLevel(nextLevel)
      })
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

function balloonSvg(shape: BalloonShape, outline = false): string {
  const stroke = outline
    ? 'fill="none" stroke="#6a4632" stroke-width="8" stroke-linejoin="round"'
    : 'fill="currentColor"'
  if (shape === 'heart') {
    return `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 68C16 50 8 34 16 22c8-12 22-8 24 4 2-12 16-16 24-4 8 12 0 28-24 46z" ${stroke}/></svg>`
  }
  if (shape === 'star') {
    return `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 6l9 20 22 2-16 14 5 21-20-12-20 12 5-21L8 28l22-2z" ${stroke}/></svg>`
  }
  if (shape === 'moon') {
    return `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M50 10a30 30 0 1 0 0 60 22 22 0 1 1 0-60z" ${stroke}/></svg>`
  }
  if (shape === 'triangle') {
    return `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 8 74 70H6z" ${stroke}/></svg>`
  }
  const gloss = outline ? '' : `<ellipse cx="32" cy="28" rx="10" ry="6" fill="#fff" opacity=".8" transform="rotate(-18 32 28)"/>`
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36" ${stroke}/>${gloss}</svg>`
}

const paintDrop = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C16 3 5 16 5 22a11 11 0 0 0 22 0C27 16 16 3 16 3z" fill="currentColor"/></svg>`

function nodeLesson(level: number): string {
  if (level <= 1) return `<span class="lesson">${rainbowBunch}</span>`
  if (level === 2 || level === 6) return `<span class="lesson drop">${paintDrop}</span>`
  if (level === 3) return `<span class="lesson">${balloonSvg('star', true)}</span>`
  if (level === 4) return `<span class="lesson">${balloonSvg('heart')}</span>`
  return `<span class="lesson">${balloonSvg('moon', true)}</span>`
}

function paintBadge(el: HTMLElement, target: Target) {
  el.classList.add('target-badge')
  el.dataset.rule = target.mode
  el.dataset.color = target.color ?? ''
  el.dataset.shape = target.shape ?? ''
  el.classList.toggle('rule-any', target.mode === 'any')
  el.classList.toggle('rule-color', target.mode === 'color')
  el.classList.toggle('rule-shape', target.mode === 'shape')
  el.classList.toggle('rule-both', target.mode === 'both')
  if (target.mode === 'any') {
    el.style.color = ''
    el.innerHTML = rainbowBunch
    return
  }
  if (target.mode === 'color' && target.color) {
    el.style.color = COLOR_HEX[target.color]
    el.innerHTML = balloonSvg('circle')
    return
  }
  if (target.mode === 'shape' && target.shape) {
    el.style.color = ''
    el.innerHTML = balloonSvg(target.shape, true)
    return
  }
  if (target.mode === 'both' && target.color && target.shape) {
    el.style.color = COLOR_HEX[target.color]
    el.innerHTML = `${balloonSvg(target.shape)}<span class="hint-icons"><i class="drop">${paintDrop}</i><i class="mini">${balloonSvg(target.shape, true)}</i></span>`
    return
  }
  el.style.color = ''
  el.innerHTML = rainbowBunch
}

const rainbowBunch = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path d="M8 64a52 52 0 0 1 104 0" fill="none" stroke="#ff4b5c" stroke-width="8" stroke-linecap="round"/>
  <path d="M16 64a44 44 0 0 1 88 0" fill="none" stroke="#ff8a2a" stroke-width="8" stroke-linecap="round"/>
  <path d="M24 64a36 36 0 0 1 72 0" fill="none" stroke="#ffd23a" stroke-width="8" stroke-linecap="round"/>
  <path d="M32 64a28 28 0 0 1 56 0" fill="none" stroke="#3dce5a" stroke-width="8" stroke-linecap="round"/>
  <path d="M40 64a20 20 0 0 1 40 0" fill="none" stroke="#3aa0ff" stroke-width="8" stroke-linecap="round"/>
  <path d="M48 64a12 12 0 0 1 24 0" fill="none" stroke="#b06bff" stroke-width="8" stroke-linecap="round"/>
</svg>`

const introNope = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 18l28 28M46 18 18 46" fill="none" stroke="#8a6244" stroke-width="8" stroke-linecap="round"/></svg>`

function demoBalloon(color: BalloonColor | null, shape: BalloonShape, outline = false): HTMLElement {
  const el = document.createElement('div')
  el.className = 'intro-balloon'
  if (outline || !color) el.innerHTML = balloonSvg(shape, true)
  else {
    el.style.color = COLOR_HEX[color]
    el.innerHTML = balloonSvg(shape)
  }
  return el
}

function otherColor(color: BalloonColor): BalloonColor {
  return COLORS.find((item) => item !== color) ?? 'blue'
}

function otherShape(shape: BalloonShape): BalloonShape {
  return SHAPES.find((item) => item !== shape) ?? 'heart'
}

function paintBalloon(button: HTMLButtonElement, balloon: Balloon, shimmer = false) {
  const color: BalloonColor = balloon.color
  const shape: BalloonShape = balloon.shape
  button.dataset.color = balloon.color
  button.dataset.shape = shape
  button.dataset.treat = balloon.treat
  button.dataset.match = shimmer ? 'yes' : 'no'
  button.className = `balloon shape-${shape}${balloon.treat === 'none' ? '' : ` treat-${balloon.treat}`}${balloon.boss ? ' boss' : ''}${shimmer ? ' shimmer' : ''}`
  button.style.color = COLOR_HEX[color]
  button.setAttribute(
    'aria-label',
    balloon.boss ? 'Big balloon' : balloon.treat === 'gold' ? 'Golden balloon' : `${balloon.color} ${shape}`,
  )
  const face = button.querySelector('.balloon-face')
  if (face) {
    face.innerHTML = balloonSvg(shape)
    if (balloon.treat === 'gold') {
      const spark = document.createElement('i')
      spark.className = 'sparkles'
      face.append(spark)
    }
  }
}
