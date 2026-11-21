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
  ensureAnchor,
  ensureDecoy,
  hintId,
  makeTarget,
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
  let pendingTarget: Target | null = null
  let brokeHeart = false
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
      for (let i = 0; i < MAX_STRIKES; i++) {
        const heart = document.createElement('span')
        const full = i < left
        const justBroke = brokeHeart && i === left
        heart.className = `life ${full ? 'on' : 'gone'}${justBroke ? ' breaking' : ''}`
        heart.innerHTML = lifeHeart
        strikesEl.append(heart)
      }
      brokeHeart = false
    }
  }

  const dropBanana = () => {
    brokeHeart = true
    shake()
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
        nope.innerHTML = introNope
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
          ? Math.min(short * 0.5, painted * 1.45, Math.max(90, height - 24))
          : Math.max(96, Math.min(200, painted * balloon.scale))
        const size = Math.min((graphic / 0.9) * 1.2, Math.max(84, height * 0.58))
        button.style.width = `${size}px`
        button.style.height = `${size}px`
        const match = balloon.boss || matches(balloon, state.target)
        button.dataset.match = match ? 'yes' : 'no'
        button.dataset.anchor = balloon.anchor ? 'yes' : 'no'
        button.dataset.hint = 'no'
        pos.style.zIndex = balloon.anchor ? '7' : '6'
        const inField =
          y - size / 2 >= 2 &&
          y + size / 2 <= height - 2 &&
          x - size / 2 >= 2 &&
          x + size / 2 <= width - 2
        button.hidden = !inField
        pos.hidden = !inField
        if (inField) shown.push(balloon.id)
      }
    }
    const quiet = performance.now() - lastCorrect
    let hint: number | null = null
    if (ready && shouldHint(state.level, quiet)) {
      const locked = hintLock != null && shown.includes(hintLock) ? hintLock : null
      const anchor = shown.find((id) => state.balloons.some((balloon) => balloon.id === id && balloon.anchor))
      hint =
        locked ??
        anchor ??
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
    const upcoming = finished < LEVEL_COUNT ? makeTarget(finished + 1, Math.random) : null
    pendingTarget = upcoming
    const preview = upcoming
      ? balloonSvg(upcoming.mode === 'shape' || upcoming.mode === 'both' ? upcoming.shape ?? 'heart' : 'circle')
      : ''
    window.clearTimeout(winTimer)
    winTimer = window.setTimeout(() => {
      if (!dead && roundToken === token && mode === 'play') {
        api.onWin({
          stars,
          next: true,
          theme: upcoming ? themeLine(upcoming) : 'All done!',
          previewHtml: preview,
          previewColor: upcoming?.color ?? (upcoming?.mode === 'shape' ? SHAPE_INK : ''),
        })
      }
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
    const stack = document.createElement('div')
    stack.className = 'badge-stack'
    badge = document.createElement('div')
    badge.className = 'target-badge'
    strikesEl = document.createElement('div')
    strikesEl.className = 'lives'
    strikesEl.setAttribute('aria-hidden', 'true')
    stack.append(badge, strikesEl)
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
    tools.append(mapButton)
    top.append(basket, stack, tools)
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
    const extra = demoBalloon(
      target.mode === 'any' ? 'yellow' : target.mode === 'shape' ? SHAPE_INK : otherColor(target.color ?? 'red'),
      target.mode === 'shape' ? otherShape(otherShape(target.shape ?? 'heart')) : 'circle',
    )
    extra.classList.add('balloon', 'demo-live', 'demo-extra')
    extra.dataset.match = target.mode === 'any' ? 'yes' : 'no'
    if (target.mode === 'any') {
      const blue = demoBalloon('blue', 'circle')
      blue.classList.add('balloon', 'demo-live', 'demo-extra')
      blue.dataset.match = 'yes'
      stage.append(blue)
    }
    stage.append(extra, good)
    if (bad) stage.append(bad)
    intro.append(stage, hand)
    field.append(intro)
    api.say(promptLine(target))
    intro.dataset.phase = 'show'
    placeHand(extra)

    const steps: Array<[number, () => void]> = [
      [
        450,
        () => {
          placeHand(good)
        },
      ],
      [
        550,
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
        400,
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
          420,
          () => {
            placeHand(miss, true)
            miss.classList.add('wobble', 'demo-hold')
            api.play('uhuh')
            shake()
          },
        ],
        [
          1200,
          () => {
            miss.remove()
            cheer()
          },
        ],
      )
    } else {
      steps.push([2000, () => cheer()])
    }
    steps.push([
      700,
      () => {
        if (dead || token !== roundToken || mode !== 'play') return
        root?.querySelectorAll('.demo-live, .level-intro').forEach((node) => node.remove())
        sweepFx()
        ready = true
        state = ensureAnchor(state)
        lastCorrect = performance.now()
        lastSpoken = performance.now()
        last = performance.now()
        sync()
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
    let forced: Target | undefined
    try {
      const raw = localStorage.getItem('tinyzoo.forceTarget')
      if (raw) forced = JSON.parse(raw) as Target
    } catch {
      forced = undefined
    }
    state = createRound(next, Math.random, keep ?? forced)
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

  const seatDrifters = (round: RoundState): RoundState => {
    if (!field) return round
    const height = field.clientHeight
    const width = field.clientWidth
    if (height < 80) return round
    const short = Math.min(width, height)
    const painted = Math.max(96, Math.min(200, short * 0.24))
    const size = Math.min((painted / 0.9) * 1.2, Math.max(84, height * 0.58))
    const minY = (size / 2 + 14) / height
    const maxY = (height - size / 2 - 14) / height
    const minX = (size / 2 + 14) / width
    const maxX = 1 - minX
    if (maxY <= minY || maxX <= minX) return round
    return {
      ...round,
      balloons: round.balloons.map((balloon) => {
        if (!balloon.alive || balloon.boss) return balloon
        const home = Math.min(maxX, Math.max(minX, balloon.home ?? balloon.x))
        if (!balloon.anchor) return balloon
        const y = balloon.y < minY || balloon.y > maxY ? maxY : balloon.y
        return { ...balloon, y, home, x: Math.min(maxX, Math.max(minX, balloon.x)) }
      }),
    }
  }

  const frame = (now: number) => {
    const generation = loop
    if (dead || generation !== loop || mode !== 'play' || celebrating || !ready) return
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    const speed = api.reducedMotion() ? 0.65 : 1
    const beforeBoss = state.boss
    const lanes = field ? laneCountFor(field.clientWidth) : 3
    state = seatDrifters(ensureDecoy(ensureAnchor(tick(state, dt * speed, Math.random, lanes))))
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
      if (!(button instanceof HTMLButtonElement) || !button.isConnected || button.hidden) return null
      const rect = button.getBoundingClientRect()
      if (rect.width < 20 || rect.bottom < 0 || rect.top > window.innerHeight) return null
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
        const kept = pendingTarget
        pendingTarget = null
        startLevel(nextLevel, kept ?? undefined)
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

const lifeHeart = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 54C12 40 6 28 12 18c6-10 16-8 20 2 4-10 14-12 20-2 6 10 0 22-20 36z" fill="#ff5d7a" stroke="#fff" stroke-width="4"/></svg>`

function balloonBody(shape: BalloonShape): string {
  if (shape === 'heart') return 'M40 66C18 50 10 34 18 22c8-12 20-8 22 4 2-12 14-16 22-4 8 12 0 28-22 44z'
  if (shape === 'star') return 'M40 8l8 18 20 2-15 13 5 19-18-11-18 11 5-19L12 28l20-2z'
  if (shape === 'moon') return 'M16 40c0-15 11-27 26-27 5 0 9 1 12 3-11 5-17 15-17 24s6 19 17 24c-3 2-7 3-12 3-15 0-26-12-26-27z'
  if (shape === 'triangle') return 'M40 10 72 66H8z'
  return ''
}

/** A balloon in the play shape: dark rim, white rim, fill, shine, string and knot. */
function balloonSvg(shape: BalloonShape, outline = false): string {
  const shine = outline
    ? ''
    : `<ellipse cx="33" cy="28" rx="9" ry="5" fill="#fff" opacity=".85" transform="rotate(-18 33 28)"/>`
  const string = `<line x1="40" y1="70" x2="44" y2="98" stroke="#6a4632" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="70" r="3.5" fill="#c4843a" stroke="#fff" stroke-width="1.5"/><circle cx="45" cy="100" r="3.2" fill="#6a4632"/>`
  if (shape !== 'circle') {
    const d = balloonBody(shape)
    return `<svg viewBox="0 0 80 108" aria-hidden="true">${string}<path d="${d}" fill="none" stroke="#3a2418" stroke-width="16" stroke-linejoin="round"/><path d="${d}" fill="${outline ? 'none' : 'currentColor'}" fill-rule="evenodd" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>${shine}</svg>`
  }
  return `<svg viewBox="0 0 80 108" aria-hidden="true">${string}<circle cx="40" cy="40" r="30" fill="none" stroke="#3a2418" stroke-width="14"/><circle cx="40" cy="40" r="30" fill="${outline ? 'none' : 'currentColor'}" stroke="#fff" stroke-width="7"/>${shine}</svg>`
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
    el.innerHTML = rainbowBadge
    return
  }
  if (target.mode === 'color' && target.color) {
    el.style.color = COLOR_HEX[target.color]
    el.innerHTML = balloonSvg('circle')
    return
  }
  if (target.mode === 'shape' && target.shape) {
    el.style.color = COLOR_HEX[SHAPE_INK]
    el.innerHTML = balloonSvg(target.shape)
    return
  }
  if (target.mode === 'both' && target.color && target.shape) {
    el.style.color = COLOR_HEX[target.color]
    el.innerHTML = balloonSvg(target.shape)
    return
  }
  el.style.color = ''
  el.innerHTML = rainbowBadge
}

const rainbowBadge = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <path d="M8 80a42 62 0 0 1 84 0" fill="none" stroke="#ff4b5c" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M16 80a34 50 0 0 1 68 0" fill="none" stroke="#ff8a2a" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M24 80a26 38 0 0 1 52 0" fill="none" stroke="#ffd23a" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M32 80a18 27 0 0 1 36 0" fill="none" stroke="#3dce5a" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M40 80a10 16 0 0 1 20 0" fill="none" stroke="#3aa0ff" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M46 80a4 8 0 0 1 8 0" fill="none" stroke="#b06bff" stroke-width="6.5" stroke-linecap="round"/>
</svg>`

const rainbowBunch = `<svg viewBox="0 4 120 68" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <path d="M8 64a52 52 0 0 1 104 0" fill="none" stroke="#ff4b5c" stroke-width="8" stroke-linecap="round"/>
  <path d="M16 64a44 44 0 0 1 88 0" fill="none" stroke="#ff8a2a" stroke-width="8" stroke-linecap="round"/>
  <path d="M24 64a36 36 0 0 1 72 0" fill="none" stroke="#ffd23a" stroke-width="8" stroke-linecap="round"/>
  <path d="M32 64a28 28 0 0 1 56 0" fill="none" stroke="#3dce5a" stroke-width="8" stroke-linecap="round"/>
  <path d="M40 64a20 20 0 0 1 40 0" fill="none" stroke="#3aa0ff" stroke-width="8" stroke-linecap="round"/>
  <path d="M48 64a12 12 0 0 1 24 0" fill="none" stroke="#b06bff" stroke-width="8" stroke-linecap="round"/>
</svg>`

const introNope = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 18l28 28M46 18 18 46" fill="none" stroke="#e56a86" stroke-width="7" stroke-linecap="round"/></svg>`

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
