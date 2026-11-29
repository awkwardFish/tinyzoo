import monkeyRaise from '../../assets/characters/monkey-raise.webp'
import sitBranch from '../../assets/characters/monkey-sit-branch.webp'
import floatArt from '../../assets/proto/proto-float.webp'
import branchArt from '../../assets/proto/proto-branch.webp'
import trunkArt from '../../assets/proto/proto-trunk.webp'
import { SCENE_SRC } from '../../assets/scenes.ts'
import { iconLock } from '../../ui/icons.ts'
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
  matches,
  popBalloon,
  promptLine,
  sceneFor,
  shapeWord,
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
import { bunchAngles, slotLayout } from './slots.ts'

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
  let rise = 0
  let riseV = 0
  let riseTarget = 0
  let climbHome: number | null = null
  let dwellTimer = 0
  let climbPhase: 'sit' | 'liftoff' | 'climb' | 'clear' | 'settle' | 'landed' = 'sit'
  let phaseAt = 0
  let hangBlend = 0
  let riderY = 0
  let settleFrom = 0
  let contactAt = 0
  let seatMark: number | null = null
  let homeX: number | null = null
  let branchShift = 0
  let bunchCount = 2
  let pendingWin = false
  let slotsReady = false
  let finaleReady = false
  let saidSwap = false
  let cheerStep = 0
  let lowPerch: HTMLElement | null = null
  let highPerch: HTMLElement | null = null
  const recentTap = new Map<number, number>()
  const cheers = ['happy', 'cheer', 'giggle', 'dance', 'bonk'] as const

  const sweepFx = () => {
    root?.querySelectorAll<HTMLElement>('.plus-one, .pop-check, .banana-fall, .toss-banana, .fly-bird').forEach((node) => {
      if (performance.now() - Number(node.dataset.born || 0) > 1100) node.remove()
    })
  }

  const pose = (name: 'hmm' | 'happy' | 'bye-pose' | 'cheer' | 'giggle' | 'dance' | 'bonk' | 'oops') => {
    if (!badge) return
    const names = ['hmm', 'happy', 'bye-pose', 'cheer', 'giggle', 'dance', 'bonk', 'oops', 'redirect']
    badge.classList.remove(...names)
    void badge.offsetWidth
    badge.classList.add(name)
    const oops = name === 'hmm' || name === 'oops'
    window.setTimeout(() => {
      badge?.classList.remove(name)
      if (oops) badge?.classList.add('redirect')
    }, oops ? 520 : 700)
    if (oops) window.setTimeout(() => badge?.classList.remove('redirect'), 1200)
  }

  const layoutMeter = () => {
    if (!meter || !root) return
    const box = root.getBoundingClientRect()
    const finale = Boolean(specFor(state.level).climb)
    const plan = slotLayout(state.target.goal, box.width || window.innerWidth, box.height || window.innerHeight, finale)
    meter.dataset.slot = String(plan.slot)
    meter.dataset.rows = String(plan.rows)
    const row = meter.querySelector<HTMLElement>('.slot-row')
    const target = meter.querySelector<HTMLElement>('.finale-target')
    if (row) {
      row.style.top = `${plan.top}px`
      row.style.left = `${plan.rowLeft}px`
      row.style.width = `${plan.per * plan.slot + plan.gap * Math.max(0, plan.per - 1)}px`
      row.style.gap = `${plan.gap}px`
    }
    for (const slot of Array.from(meter.querySelectorAll<HTMLElement>('.slot'))) {
      slot.style.width = `${plan.slot}px`
      slot.style.height = `${Math.round(plan.slot * 1.22)}px`
    }
    if (target) {
      target.hidden = !finale
      target.style.top = `${plan.top}px`
      target.style.left = `${plan.groupLeft}px`
      target.style.width = `${plan.targetW}px`
      target.style.height = `${Math.round(plan.targetW * 1.22)}px`
    }
  }

  const paintBunch = () => {
    const poseEl = badge?.querySelector('.mascot-pose')
    if (!poseEl || !specFor(state.level).climb) return
    let bunch = poseEl.querySelector<HTMLElement>('.bunch')
    if (!bunch) {
      bunch = document.createElement('div')
      bunch.className = 'bunch'
      poseEl.append(bunch)
    }
    const color = state.target.color ?? 'red'
    const shape = state.target.mode === 'shape' ? state.target.shape ?? 'star' : 'circle'
    const key = `${bunchCount}:${color}:${shape}`
    if (bunch.dataset.key === key) return
    bunch.dataset.key = key
    bunch.dataset.count = String(bunchCount)
    const angles = bunchAngles(bunchCount)
    bunch.replaceChildren()
    angles.forEach((deg, index) => {
      const rad = (deg * Math.PI) / 180
      const room = root?.clientHeight ?? 800
      const short = room < 520
      const len = Math.min(short ? 32 : 50, Math.max(short ? 22 : 36, room * (short ? 0.05 : 0.065))) + (index % 2) * 2
      const x = Math.sin(rad) * len
      const y = -Math.cos(rad) * len
      const string = document.createElement('div')
      string.className = 'bunch-string'
      string.dataset.angle = String(deg)
      string.style.cssText = `position:absolute;left:0;top:0;width:3px;height:${len}px;background:#7a4a28;border-radius:2px;transform-origin:50% 100%;transform:translate(-50%, -100%) rotate(${deg}deg)`
      const balloon = document.createElement('div')
      balloon.className = 'bunch-balloon'
      balloon.dataset.angle = String(deg)
      balloon.style.left = `${x}px`
      balloon.style.top = `${y}px`
      balloon.style.color = COLOR_HEX[color]
      balloon.innerHTML = balloonSvg(shape, { clip: `bunch${roundToken}${index}` })
      bunch?.append(string, balloon)
    })
  }

  const paintChrome = () => {
    if (!meter || !badge) return
    const goal = state.target.goal
    const finale = Boolean(specFor(state.level).climb)
    const slotCount = finale ? 0 : goal
    if (meter.dataset.goal !== String(goal) || meter.querySelectorAll('.slot').length !== slotCount) {
      meter.dataset.goal = String(goal)
      const target = finale
        ? `<div class="finale-target" style="color:${COLOR_HEX[state.target.color ?? 'red']}">${balloonSvg('circle', { clip: `finale${roundToken}` })}</div>`
        : ''
      const slots = finale ? '' : `<div class="slot-row">${Array.from({ length: goal }, () => `<div class="slot">${outlineSvg()}</div>`).join('')}</div>`
      meter.innerHTML = `${target}${slots}`
      shownFilled = 0
    }
    meter.dataset.filled = String(finale ? state.popped : shownFilled)
    if (state.target.swapped && !saidSwap) {
      saidSwap = true
      const word = state.target.mode === 'shape' ? shapeWord(state.target.shape ?? 'star') : (state.target.color ?? 'blue')
      api.say(`Now ${word}!`)
      pose('cheer')
    }
    badge.hidden = false
    paintHold(badge, state.target)
    layoutMeter()
    if (finale) paintBunch()
  }

  const maybeFinish = () => {
    if (!pendingWin || celebrating) return
    if (specFor(state.level).climb && !finaleReady) return
    if (!slotsReady) return
    win()
  }

  const flyToSlot = (color: BalloonColor, shape: BalloonShape, cx: number, cy: number) => {
    if (!meter || !root) return
    const index = shownFilled + root.querySelectorAll('.slot-flyer').length
    const slot = meter.querySelectorAll<HTMLElement>('.slot')[index]
    if (!slot) return
    const flyer = document.createElement('div')
    flyer.className = 'slot-flyer'
    flyer.style.color = COLOR_HEX[color]
    const startW = 52
    flyer.style.width = `${startW}px`
    flyer.style.height = `${Math.round(startW * 1.2)}px`
    flyer.innerHTML = balloonSvg(shape, { clip: `fly${roundToken}${index}` })
    const host = root.getBoundingClientRect()
    flyer.style.left = `${cx - host.left - startW / 2}px`
    flyer.style.top = `${cy - host.top - 10}px`
    root.append(flyer)
    const from = flyer.getBoundingClientRect()
    const box = slot.getBoundingClientRect()
    const dx = box.left + box.width / 2 - (from.left + from.width / 2)
    const dy = box.top + box.height / 2 - (from.top + from.height / 2)
    const scale = Math.max(0.45, box.width / startW)
    flyer.animate(
      [
        { transform: 'translate(0px, 0px) scale(1)' },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.45 - 28}px) scale(${0.7 + scale * 0.3})`, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
      ],
      { duration: 720, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' },
    ).onfinish = () => {
      flyer.remove()
      slot.classList.add('filled', 'boing')
      slot.style.color = COLOR_HEX[color]
      slot.innerHTML = balloonSvg(shape, { clip: `slot${roundToken}${index}` })
      shownFilled = Math.max(shownFilled, index + 1)
      if (meter) meter.dataset.filled = String(shownFilled)
      api.play('pop', 1.35)
      if (shownFilled >= state.target.goal) {
        Array.from(meter!.querySelectorAll<HTMLElement>('.slot')).forEach((node, i) => {
          node.style.animationDelay = `${i * 70}ms`
          node.classList.add('wave')
        })
        api.particles.confetti(api.reducedMotion(), false)
        api.play('win')
        slotsReady = true
        window.setTimeout(() => maybeFinish(), 2400)
      }
    }
  }

  const bye = () => pose('bye-pose')

  const smooth = (u: number) => {
    const x = Math.min(1, Math.max(0, u))
    return x * x * (3 - 2 * x)
  }

  const placeClimb = () => {
    if (!badge || !lowPerch || !highPerch || !root) return
    const now = performance.now()
    const t = Math.min(Math.max(rise / Math.max(1, state.target.goal), 0), 1)
    const screen = root.closest<HTMLElement>('.play-screen')
    screen?.style.setProperty('--climb-pos', `${100 - t * 62}%`)
    const trunk = root.querySelector<HTMLElement>('.climb-trunk')
    if (trunk) trunk.style.transform = `translateY(${t * 14}vh)`
    const hostNow = root.getBoundingClientRect()
    const perchBottom = Math.max(20, hostNow.height * 0.38 - 98)
    lowPerch.style.bottom = `${perchBottom - t * hostNow.height * 0.9}px`
    lowPerch.style.opacity = t < 0.62 ? '1' : String(Math.max(0, 1 - (t - 0.62) / 0.2))
    lowPerch.hidden = t > 0.88
    const approach = smooth(Math.max(0, (t - 0.5) / 0.5))
    highPerch.style.top = 'auto'
    highPerch.style.bottom = `${perchBottom + (1 - approach) * hostNow.height * 0.92}px`
    highPerch.style.opacity = '1'
    highPerch.hidden = false
    const host = root.getBoundingClientRect()
    const seatTop = (perch: HTMLElement) => {
      const branch = perch.querySelector('.branch')?.getBoundingClientRect()
      if (!branch || branch.height < 8 || perch.hidden) return null
      const riderH = badge?.offsetHeight || host.height * 0.28
      const surface = branch.top + branch.height * 0.58
      return {
        top: surface - host.top - riderH + 16,
        left: branch.left - host.left + 18,
        woodTop: branch.top - host.top,
      }
    }
    const low = seatTop(lowPerch)
    const high = seatTop(highPerch)
    if (low && climbHome == null) {
      climbHome = low.top
      riderY = low.top
      homeX = low.left
      seatMark = low.woodTop
    }
    const home = climbHome ?? low?.top ?? riderY
    const riderH = badge.offsetHeight || host.height * 0.28
    const branchTop = high?.woodTop ?? null
    const short = host.height < 520
    const back = document.querySelector('.home-back')?.getBoundingClientRect()
    const bunchUp = short ? 56 : 96
    const ceiling = 4 + bunchUp
    const hangY = Math.max(ceiling, Math.min(host.height * 0.42 - riderH * 0.35, host.height - riderH - 12))
    const floorY = host.height - riderH - (short ? 28 : 16)
    const clampY = (y: number) => Math.max(ceiling, Math.min(floorY, y))
    if (climbPhase === 'sit' && riseTarget > 0.08) {
      climbPhase = 'liftoff'
      phaseAt = now
      settleFrom = riderY
    }
    if (climbPhase === 'liftoff' && now - phaseAt > 680) {
      climbPhase = 'climb'
      phaseAt = now
    }
    let x = homeX ?? low?.left ?? high?.left ?? 0
    if (climbPhase === 'sit') {
      riderY = low?.top ?? home
      x = low?.left ?? x
      hangBlend = 0
    } else if (climbPhase === 'liftoff') {
      const u = Math.min(1, (now - phaseAt) / 680)
      const risen = 1 - (1 - u) * (1 - u)
      riderY = settleFrom + (hangY - settleFrom) * risen
      hangBlend = smooth(u)
      x = homeX ?? x
    } else if (climbPhase === 'climb') {
      riderY += (hangY - riderY) * 0.08
      hangBlend = 1
      const feet = riderY + riderH
      if (branchTop != null && branchTop > feet - 90 && branchTop < feet + 36 && t > 0.62) {
        climbPhase = 'clear'
        phaseAt = now
        settleFrom = riderY
      }
    }
    if (climbPhase === 'clear') {
      hangBlend = 1
      const hop = Math.max(ceiling, settleFrom - Math.min(short ? 28 : 42, host.height * 0.05))
      riderY += (hop - riderY) * 0.16
      const feet = riderY + riderH
      const nearSeat = seatMark == null || (branchTop != null && branchTop > seatMark - 48)
      if (branchTop != null && feet < branchTop - 4 && nearSeat && (t > 0.8 || pendingWin)) {
        climbPhase = 'settle'
        phaseAt = now
        settleFrom = riderY
      }
    }
    if (climbPhase === 'settle') {
      const seat = high?.top ?? home
      const hover = branchTop != null ? Math.min(settleFrom, branchTop - riderH - 14) : settleFrom
      if (branchShift > 12) {
        riderY += (hover - riderY) * 0.2
        hangBlend = 1
        phaseAt = now
      } else {
        const u = Math.min(1, (now - phaseAt) / 180)
        riderY = hover + (seat - hover) * smooth(u)
        hangBlend = u < 0.05 ? 1 : 0
        x = homeX ?? x
        if (u >= 1) {
          climbPhase = 'landed'
          phaseAt = now
          contactAt = now
          riderY = seat
          hangBlend = 0
        }
      }
    }
    if (climbPhase === 'landed') {
      riderY = high?.top ?? riderY
      x = homeX ?? x
      hangBlend = 0
      if (pendingWin && !finaleReady) {
        finaleReady = true
        window.clearTimeout(dwellTimer)
        dwellTimer = window.setTimeout(() => maybeFinish(), 1600)
      }
    }
    if (pendingWin && t > 0.98 && climbPhase !== 'settle' && climbPhase !== 'landed' && climbPhase !== 'clear') {
      climbPhase = 'clear'
      phaseAt = now
      settleFrom = riderY
    }
    const feetNow = riderY + riderH
    const beside = branchTop != null && branchTop < feetNow - 10 && (climbPhase === 'climb' || climbPhase === 'clear' || climbPhase === 'liftoff')
    const riderW = badge.offsetWidth || (short ? 140 : 200)
    const wantShift = beside ? Math.max(0, (homeX ?? x) + riderW + 18 - 58) : 0
    branchShift += (wantShift - branchShift) * (beside ? 0.18 : 0.22)
    if (!beside && branchShift < 0.5) branchShift = 0
    highPerch.style.left = `${branchShift.toFixed(1)}px`
    riderY = clampY(riderY)
    const minLeft = 8
    const maxLeft = Math.max(minLeft, host.width - riderW - 8)
    if (short && back) x = Math.max(x, back.right - host.left + 14)
    x = Math.max(minLeft, Math.min(maxLeft, x))
    const flying = climbPhase === 'liftoff' || climbPhase === 'climb' || climbPhase === 'clear' || (climbPhase === 'settle' && hangBlend > 0.45)
    badge.classList.toggle('flying', flying)
    badge.classList.toggle('seated', !flying)
    badge.classList.toggle('grounded', hangBlend < 0.2)
    badge.dataset.phase = climbPhase
    const poseEl = badge.querySelector<HTMLElement>('.mascot-pose')
    const sitImg = badge.querySelector<HTMLElement>('.buddy.sit')
    const hangImg = badge.querySelector<HTMLElement>('.buddy.hang')
    if (sitImg) sitImg.style.opacity = String(1 - hangBlend)
    if (hangImg) hangImg.style.opacity = String(hangBlend)
    let scaleY = 1
    const squashAge = climbPhase === 'settle' && branchShift <= 12 ? now - phaseAt : climbPhase === 'landed' ? now - contactAt + 160 : -1
    if (squashAge >= 0 && squashAge < 320) {
      const p = squashAge / 320
      scaleY = p < 0.35 ? 1 - 0.08 * (p / 0.35) : p < 0.7 ? 0.92 + 0.12 * ((p - 0.35) / 0.35) : 1.04 - 0.04 * ((p - 0.7) / 0.3)
    }
    if (poseEl) poseEl.style.transform = scaleY === 1 ? '' : `scale(1, ${scaleY.toFixed(3)})`
    badge.style.top = `${riderY}px`
    badge.style.left = `${x}px`
    paintBunch()
    const bunch = poseEl?.querySelector<HTMLElement>('.bunch')
    if (bunch) {
      const handX = (short ? 82 : 76) - hangBlend * (short ? 6 : 4)
      const handY = (short ? 8 : 18) * (1 - hangBlend) + hangBlend * (short ? 0 : 2)
      bunch.style.left = `${handX}%`
      bunch.style.top = `${handY}%`
      bunch.style.transform = ''
    }
  }

  const hudBottom = () => {
    const rows = meter?.querySelector('.slot-row')?.getBoundingClientRect()
    const target = meter?.querySelector('.finale-target')?.getBoundingClientRect()
    const back = document.querySelector('.home-back')?.getBoundingClientRect()
    const pause = document.querySelector('.open-map')?.getBoundingClientRect()
    let bottom = Math.max(back?.bottom ?? 0, pause?.bottom ?? 0)
    if (rows && rows.height > 8) bottom = Math.max(bottom, rows.bottom)
    if (target && target.width > 8 && target.height > 8) bottom = Math.max(bottom, target.bottom)
    return bottom + 10
  }

  const playBand = () => {
    const host = field?.getBoundingClientRect()
    const width = host?.width ?? 0
    const height = host?.height ?? 0
    const hold = root?.querySelector('.hold')?.getBoundingClientRect()
    const climb = Boolean(specFor(state.level).climb)
    const left = climb
      ? Math.max(width * 0.54, 160)
      : hold && host
        ? Math.max(96, hold.left - host.left + hold.width * 0.62)
        : 96
    const right = Math.max(left + 80, width - 10)
    const free = Math.max(72, right - left)
    return { left, right, free, size: bodySize(width, height, free), width, height }
  }

  const sync = () => {
    if (!field || mode !== 'play') return
    const height = field.clientHeight
    const example = badge?.querySelector<HTMLElement>('.example')
    const heldBox = badge?.querySelector<HTMLElement>('.held')
    if (example && heldBox && !specFor(state.level).climb) {
      const host = field.getBoundingClientRect()
      const holdBox = badge?.getBoundingClientRect()
      const holdRight = holdBox ? holdBox.right - host.left : 140
      let held = Math.round(liveHeldSize(host.width, host.height, holdRight) * 1.05)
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
      const lanes = Math.max(1, state.laneCount || specFor(state.level).cap)
      const free = Math.max(72, band.right - band.left)
      let graphic = balloon.boss ? Math.min(band.size * 2.2, height * 0.42) : Math.min(band.size, free / (1 + (lanes - 1) * 1.45))
      graphic = Math.max(64, graphic)
      const step = graphic * 1.45
      const row = graphic + (lanes - 1) * step
      const origin = band.left + Math.max(0, (free - row) / 2)
      const sway = api.reducedMotion() || balloon.boss ? 0 : Math.sin(balloon.phase) * 6
      const y = balloon.y * height
      let x = balloon.boss ? band.width / 2 : origin + balloon.lane * step + graphic / 2 + sway
      if (specFor(state.level).climb) {
        const reserve = band.width * 0.78
        const room = Math.max(70, band.width - 14 - reserve)
        const fit = room / (1 + (lanes - 1) * 1.28)
        graphic = Math.max(48, Math.min(graphic, fit))
        const climbStep = graphic * 1.28
        x = reserve + balloon.lane * climbStep + graphic / 2 + sway
      }
      flight.push({ pos, x, y, r: graphic / 2 })
      pos.dataset.homeX = String(origin + balloon.lane * step + graphic / 2)
      if (button) {
        button.style.width = `${graphic}px`
        button.style.height = `${graphic}px`
        const hud = hudBottom()
        const balloonTop = field.getBoundingClientRect().top + y - graphic / 2
        const fade = Math.max(36, graphic * 0.7)
        let fadeOpacity = 1
        if (balloonTop <= hud) fadeOpacity = 0
        else if (balloonTop < hud + fade) fadeOpacity = (balloonTop - hud) / fade
        button.style.opacity = String(fadeOpacity)
        pos.style.visibility = fadeOpacity <= 0.02 ? 'hidden' : 'visible'
        if (fadeOpacity <= 0.02) button.style.pointerEvents = 'none'
        const face = button.querySelector<HTMLElement>('.balloon-face')
        if (face) face.style.transform = `rotate(${Math.sin(balloon.phase * 1.15) * 8}deg)`
        const match = balloon.boss || matches(balloon, state.target)
        button.dataset.match = match ? 'yes' : 'no'
        button.dataset.lane = String(balloon.lane)
        button.dataset.y = balloon.y.toFixed(3)
        button.dataset.hint = 'no'
        button.classList.toggle('guide', Boolean(balloon.guide) && match)
        pos.style.zIndex = '6'
        button.hidden = false
        pos.hidden = false
        const top = y - graphic / 2
        const bottom = y + graphic / 2
        const onScreen = bottom > 2 && top < height - 2
        button.style.pointerEvents = onScreen && fadeOpacity > 0.35 ? 'auto' : 'none'
        if (onScreen) shown.push(balloon.id)
      }
    }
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
      pose('oops')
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
      pose(cheers[cheerStep % cheers.length] ?? 'happy')
      cheerStep += 1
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
      const shape = (button.dataset.shape as BalloonShape) || 'circle'
      caught.push(color)
      api.particles.burst(cx, cy, COLOR_HEX[color], streak >= 3 ? 28 : 18, false)
      sparkle(result.combo, cx, cy)
      pendingWin = result.done
      if (!specFor(state.level).climb) finaleReady = true
      else {
        bunchCount = 2 + state.popped
        riseTarget = state.popped >= state.target.goal ? state.target.goal + 0.5 : state.popped
        paintBunch()
        if (meter) meter.dataset.filled = String(state.popped)
        if (result.done) {
          slotsReady = true
          api.particles.confetti(api.reducedMotion(), false)
          api.play('win')
          window.clearTimeout(dwellTimer)
          dwellTimer = window.setTimeout(() => {
            finaleReady = true
            maybeFinish()
          }, 7000)
        }
      }
      if (!specFor(state.level).climb) flyToSlot(color, shape, cx, cy)
    }
    if (result.type === 'wrong') badge?.classList.add('remind')
    if (result.type === 'boss') {
      api.play('pop', 1 + Math.min(5, result.taps) * 0.08)
      api.play('happy')
      buzz(16)
      pose('happy')
      lastCorrect = performance.now()
      caught.push((button.dataset.color as BalloonColor) || state.target.color || 'yellow')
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
    const climbing = Boolean(specFor(state.level).climb)
    const sittingSrc = climbing ? sitBranch : poseReady?.src || monkeyRaise
    const hangImg = climbing ? `<img class="buddy hang" alt="" src="${floatArt}" style="opacity:0" />` : ''
    badge.innerHTML = `<span class="perch" aria-hidden="true"></span><span class="mascot-pose"><svg class="leash" viewBox="0 0 34 120" preserveAspectRatio="none" aria-hidden="true"><path d="M15 1 C 28 36, 6 78, 17 119" stroke="#7a4a28" stroke-width="5" fill="none" stroke-linecap="round"/></svg><img class="buddy sit" alt="" src="${sittingSrc}" />${hangImg}<span class="held"><span class="halo" aria-hidden="true"></span><span class="example"></span><span class="gift-tag" hidden></span><span class="pips" hidden><i></i><i></i><i></i></span></span></span>`
    mascot = badge.querySelector('img.sit')
    if (mascot) mascot.dataset.stay = 'monkey'
    badge.addEventListener('click', () => {
      api.play('ui')
      api.say(promptLine(state.target))
      badge?.classList.add('remind')
      window.setTimeout(() => badge?.classList.remove('remind'), 600)
    })
    meter = document.createElement('div')
    meter.className = 'slot-meter meter'
    meter.setAttribute('aria-hidden', 'true')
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
    const climb = Boolean(specFor(state.level).climb)
    root.classList.toggle('climb', climb)
    root.closest('.play-screen')?.classList.toggle('finale-climb', climb)
    lowPerch = document.createElement('div')
    highPerch = document.createElement('div')
    lowPerch.className = 'perch low-perch'
    highPerch.className = 'perch high-perch'
    const perchHtml = `<img class="branch" alt="" src="${branchArt}" />`
    lowPerch.innerHTML = perchHtml
    highPerch.innerHTML = perchHtml
    const climbTrunk = document.createElement('img')
    climbTrunk.className = 'climb-trunk'
    climbTrunk.alt = ''
    climbTrunk.src = trunkArt
    lowPerch.hidden = !climb
    highPerch.hidden = !climb
    applyScene(state.target.scene ?? sceneFor(state.level))
    root.append(field, climbTrunk, lowPerch, highPerch, badge, meter, mapButton)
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
    rise = 0
    riseV = 0
    riseTarget = 0
    climbHome = null
    climbPhase = 'sit'
    hangBlend = 0
    riderY = 0
    seatMark = null
    homeX = null
    branchShift = 0
    bunchCount = 2
    pendingWin = false
    window.clearTimeout(dwellTimer)
    slotsReady = false
    finaleReady = !specFor(next).climb
    saidSwap = false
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
    const lanes = specFor(state.level).cap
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
    if (specFor(state.level).climb) {
      const goal = state.target.goal
      if (riseTarget > goal && rise > goal + 0.16) riseTarget = goal
      const err = riseTarget - rise
      const omega = 5.2
      riseV += (omega * omega * err - 2 * omega * riseV) * dt
      rise += riseV * dt
      placeClimb()
    }
    sweepFx()
    layoutMeter()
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
  pink: '#ff8ab8',
}

function outlineSvg() {
  return `<svg viewBox="0 0 100 132" aria-hidden="true"><path d="M50 6C76 6 92 30 92 54C92 84 72 102 50 110C28 102 8 84 8 54C8 30 24 6 50 6Z" fill="#fffaf2" stroke="#6a4632" stroke-width="5"/><ellipse cx="36" cy="38" rx="10" ry="14" fill="#fff" opacity=".9" transform="rotate(-18 36 38)"/><path d="M43 110h14l-7 8z" fill="#6a4632"/><path d="M50 118v10" stroke="#6a4632" stroke-width="4" stroke-linecap="round"/></svg>`
}

/** Held-balloon size from the live jar layout in 6cd0e76, so the ring stays the same without the jar. */
function liveHeldSize(width: number, height: number, holdRight: number): number {
  const jarWidth = Math.min(width, height) * 0.35
  const jarLeft = width - 12 - jarWidth
  const free = Math.max(72, jarLeft - 8 - holdRight - 8)
  return bodySize(width, height, free)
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
