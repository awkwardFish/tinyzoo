import branchArt from '../../assets/proto/proto-branch.webp'
import trunkArt from '../../assets/proto/proto-trunk.webp'
import { createRig, type Rig } from '../../fx/rive.ts'
import { frontSlot, mountLayeredScene, type LayeredScene } from '../../ui/layeredScene.ts'
import { iconLock } from '../../ui/icons.ts'
import type { GameApi, RunningGame } from '../types.ts'
import {
  COLORS,
  CROWD,
  SHAPE_INK,
  createRound,
  seedFlight,
  ensureAnchor,
  ensureDecoy,
  fitLanes,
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
import type { MonkeyLevels } from './progress.ts'
import { LEVEL_LIST, levelDef, nextLevel, type LevelDef, type LevelId } from './levels.ts'
import { levelArt, type V4Context, type V4Level } from './v4/host.ts'
import { atMost, saveData, warmImages, whenIdle } from '../../ui/preload.ts'
import { preloadScene } from '../../ui/layeredScene.ts'
import { createTwins } from './v4/twins.ts'
import { createTrack } from './v4/track.ts'
import { createPattern } from './v4/pattern.ts'
import { createSteer } from './v4/steer.ts'
import './v4/v4.css'
import { slotLayout } from './slots.ts'
import { COLOR_HEX, balloonSvg, paintHeld } from './art.ts'
import { TRUNK, boxTopAt, branchGeometry, cameraLift, climbPlan, finaleRigW, flyFigure, heldReach, logTopArt } from './stage.ts'
import { RISE } from './rise.ts'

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

/** Decode the finale trunk and branch once, so the tree is drawn with the monkey, never after him. */
function decodeTree(): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve()
  return Promise.all(
    [trunkArt, branchArt].map((src) => {
      const image = new Image()
      image.src = src
      return image.decode().catch(() => undefined)
    }),
  ).then(() => undefined)
}

export function createMonkeyGame(api: GameApi): RunningGame {
  let treeReady: Promise<void> = Promise.resolve()
  // v4: the map and progress are keyed by level id (levels.ts). Pop and climb run today's v3 code with
  // the v3 level number in `level`; the new levels run their own module.
  let levels: MonkeyLevels = api.loadMonkeyLevels()
  let currentId: LevelId = 'pop-colour'
  let level = 1
  let state: RoundState = createRound(level, Math.random)
  let mode: 'map' | 'play' = 'play'
  let justUnlocked: LevelId | null = null
  let mod: V4Level | null = null
  const played = new Set<LevelId>()
  let root: HTMLElement | null = null
  let field: HTMLElement | null = null
  let meter: HTMLElement | null = null
  let badge: HTMLElement | null = null
  let scene: LayeredScene | null = null
  let rig: Rig | null = null
  let rigGreeted = false
  let heldKey = ''
  let holdTimer = 0
  let tree: HTMLElement | null = null
  let panX = 0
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
  /** Finale: his seat height above the log (body-box heights), eased one step per balloon. */
  let seatNow = 0
  let easeFrom = 0
  let easeStep = 0
  let easeAt = 0
  let easeDur = 0
  let camLift = 0
  let liftTimer = 0
  let dwellTimer = 0
  let climbPhase: 'sit' | 'liftoff' | 'climb' | 'over' | 'settle' | 'landed' = 'sit'
  let phaseAt = 0
  let riderY = 0
  let riderX = 0
  let homeX: number | null = null
  let homeY: number | null = null
  let bunchCount = 0
  let pendingWin = false
  let slotsReady = false
  let finaleReady = false
  let saidSwap = false
  let cheerStep = 0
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
    // Keep the row clear of the balloon in his hand (its box from the rig geometry).
    let keepClear: { right: number; top: number } | undefined
    const hold = badge?.getBoundingClientRect()
    if (hold && hold.width > 4 && !finale) {
      const reach = heldReach()
      keepClear = { right: hold.left - box.left + hold.width * reach.right, top: hold.top - box.top + hold.height * reach.top }
    }
    const plan = slotLayout(state.target.goal, box.width || window.innerWidth, box.height || window.innerHeight, finale, keepClear)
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

  /** What the Rive monkey holds: the target balloon on sitting levels, the bunch on the finale perches. */
  const paintHeldArt = () => {
    if (!rig) return
    const target = state.target
    const climb = Boolean(specFor(state.level).climb)
    const rainbow = target.mode === 'any'
    const shape = climb
      ? target.mode === 'shape'
        ? target.shape ?? 'star'
        : 'circle'
      : target.mode === 'shape' || target.mode === 'both'
        ? target.shape ?? 'heart'
        : 'circle'
    const color = rainbow
      ? '#ff4b5c'
      : target.goldRule === 'required'
        ? '#ffe14a'
        : COLOR_HEX[target.color ?? (climb ? 'red' : SHAPE_INK)]
    const glow = specFor(state.level).glow ? color : target.goldRule === 'bonus' || target.goldRule === 'required' ? '#ffe14a' : null
    // The finale: one balloon per pop so far (he starts with none).
    const count = climb ? Math.max(1, bunchCount) : 1
    const key = `${shape}:${color}:${rainbow}:${glow}:${count}${climb ? ":bunch" : ""}`
    if (key === heldKey) return
    heldKey = key
    const token = roundToken
    // The finale bunch uses bunch-size balloons from the first one (what the rig's headroom is sized for).
    void paintHeld({ shape, color, rainbow, glow, count, bunch: climb }).then((art) => {
      if (!rig || token !== roundToken || heldKey !== key) return
      void rig.setHeld(art).then(() => {
        if (badge && heldKey === key) badge.dataset.heldArt = key
      })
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
    paintHeldArt()
    layoutMeter()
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
        // Goal done: he lets the balloon go (it floats away in the rig) and cheers.
        rig?.setHold(false)
        const token = roundToken
        window.clearTimeout(holdTimer)
        holdTimer = window.setTimeout(() => {
          if (rig && token === roundToken) rig.fire('happy')
        }, 950)
        window.setTimeout(() => maybeFinish(), 2400)
      }
    }
  }

  const bye = () => pose('bye-pose')

  const smooth = (u: number) => {
    const x = Math.min(1, Math.max(0, u))
    return x * x * (3 - 2 * x)
  }

  /** Screen y of the log's top edge under a screen x (scroll not applied). */
  const logTopAt = (x: number) => {
    if (!scene) return (root?.clientHeight ?? 800) * 0.9
    const geo = scene.geometry()
    return scene.midPoint((x - geo.stripLeft) / geo.stripScale, logTopArt((x - geo.stripLeft) / geo.stripScale)).y
  }

  /** Where he sits on the log: body box left/top. Same rule in portrait and landscape. */
  const logSeat = (minLeft = 0) => {
    const host = root?.getBoundingClientRect()
    const boxW = badge?.offsetWidth || 110
    const boxH = badge?.offsetHeight || 124
    const width = host?.width || window.innerWidth
    const safeL = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-l')) || 0
    const left = Math.max(12 + safeL, width * 0.04, minLeft)
    // Sit into the bark a little: his seat is on the top of the log, not on its edge.
    const wood = Math.min(logTopAt(left + boxW * 0.3), logTopAt(left + boxW * 0.5), logTopAt(left + boxW * 0.7))
    return { left, top: wood - boxH * 0.93, boxW, boxH }
  }

  const placeSit = () => {
    if (!badge || specFor(state.level).climb) return
    const seat = logSeat()
    badge.style.left = `${seat.left.toFixed(1)}px`
    badge.style.top = `${seat.top.toFixed(1)}px`
  }

  const setFlying = (flying: boolean) => {
    if (!badge) return
    if (badge.classList.contains('flying') === flying) return
    // The rig has both poses (monkey.riv v3): fly_up / fly_land play inside it.
    rig?.setFlying(flying)
    badge.classList.toggle('flying', flying)
    badge.classList.toggle('seated', !flying)
  }

  /** Bottom of the HUD buttons that sit over a horizontal span (left..right), in host px. */
  const hudOver = (left: number, right: number) => {
    const host = root?.getBoundingClientRect()
    if (!host) return 0
    let bottom = 0
    for (const node of Array.from(document.querySelectorAll('.home-back, .open-map, .finale-target, .slot-row'))) {
      const box = node.getBoundingClientRect()
      if (box.width < 4 || box.height < 4) continue
      const l = box.left - host.left
      const r = box.right - host.left
      if (r < left || l > right) continue
      bottom = Math.max(bottom, box.bottom - host.top)
    }
    return bottom
  }

  /** Rig width on other levels, from the same rule as --rig-w in global.css. */
  const normalRigW = (width: number, height: number) =>
    width > height ? Math.min(220, Math.max(84, height * 0.24)) : Math.min(220, Math.max(96, Math.min(width, height) * 0.28))

  const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2)

  /** Ease him to the seat for `n` balloons (the last one also drifts him over the branch). */
  const easeTo = (n: number) => {
    easeFrom = seatNow
    easeStep = n
    easeAt = performance.now()
    const last = n >= state.target.goal
    easeDur = (last ? RISE.lastS : RISE.stepS) * 1000
    climbPhase = last ? 'over' : 'climb'
    phaseAt = easeAt
  }

  /**
   * A balloon added on the finale (art/v1/rive/monkey/README.md, "Game sequence per balloon"): the first
   * one puts a balloon in his hand and, 0.6 s later, he lifts off to seat(1); each further one fires `rise`
   * and eases him up one step. No threshold: every balloon moves him.
   */
  const climbStep = (n: number) => {
    if (!rig) return
    const token = roundToken
    if (climbPhase === 'sit') {
      climbPhase = 'liftoff'
      phaseAt = performance.now()
      rig.setHold(true)
      window.clearTimeout(liftTimer)
      liftTimer = window.setTimeout(() => {
        if (dead || token !== roundToken || climbPhase !== 'liftoff') return
        setFlying(true)
        easeTo(Math.max(1, bunchCount))
      }, 600)
      return
    }
    // During the 0.6 s hold-in the lift-off eases to the latest count.
    if (climbPhase === 'liftoff') return
    if (climbPhase === 'climb' || climbPhase === 'over') {
      rig.fire('rise')
      if (n > easeStep) easeTo(n)
    }
  }

  /**
   * The finale, one framing rule for both orientations (climbPlan). He starts on the log, low on screen.
   * Each balloon lifts him one step toward a branch that comes in from the side; the branch is as high as
   * the screen allows (his bunch reaches the top margin on the last step), never lower than the art's
   * height, and when it cannot fit the camera lifts with him. On the last step he drifts over the branch
   * (a short, size-relative distance; the tree pans the rest), `flying` goes false and he drops onto it.
   */
  const placeClimb = () => {
    if (!badge || !tree || !root || !scene) return
    const now = performance.now()
    const geo = scene.geometry()
    const W = geo.width
    const H = geo.height
    const normal = normalRigW(W, H)
    const rigW = finaleRigW(H, normal, (badge.offsetHeight || 124) / (badge.offsetWidth || 110), RISE)
    if (root.dataset.rigW !== String(rigW)) {
      root.dataset.rigW = String(rigW)
      root.style.setProperty('--rig-w', `${rigW}px`)
    }
    const boxW = badge.offsetWidth || rigW
    const boxH = badge.offsetHeight || rigW * 1.124
    const fig = flyFigure(RISE)
    if (homeX == null || homeY == null || climbPhase === 'sit') {
      // Far enough right that his bunch never rises under the back button.
      const host = root.getBoundingClientRect()
      const back = document.querySelector('.home-back')?.getBoundingClientRect()
      const clearBack = back && back.width > 4 ? back.right - host.left + 8 - fig.bunchLeft * boxW : 0
      const seat = logSeat(clearBack)
      homeX = seat.left
      homeY = seat.top
    }
    const logTop = homeY + boxH * 0.93
    const safeT = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0
    const topClear = Math.max(H * 0.03, safeT + 6, hudOver(homeX + fig.bunchLeft * boxW, homeX + fig.bunchRight * boxW))
    const plan = climbPlan({ boxH, logTop, topClear, plan: RISE })
    const landY = logTop - plan.branch * boxH
    const hangRight = homeX + fig.right * boxW
    const g = branchGeometry({ width: W, height: H, boxW, hangRight, landY })
    // Lay out the tree once per size: trunk and branch are one rigid group.
    const sizeKey = `${W}x${H}:${boxW}:${Math.round(landY)}:${Math.round(hangRight)}`
    if (tree.dataset.size !== sizeKey) {
      const trunk = tree.querySelector<HTMLElement>('.climb-trunk')
      const branch = tree.querySelector<HTMLElement>('.climb-branch')
      if (trunk) {
        trunk.style.left = `${g.trunk.left}px`
        trunk.style.top = `${g.trunk.top}px`
        trunk.style.width = `${g.trunk.width}px`
        trunk.style.height = `${g.trunk.height}px`
        // A tall trunk from one sheet: copies stacked with every other one flipped, so each join meets its own edge.
        const tileH = g.trunk.width * (TRUNK.h / TRUNK.w)
        const count = Math.max(1, Math.ceil(g.trunk.height / tileH))
        trunk.replaceChildren()
        for (let i = 0; i < count; i++) {
          const tile = document.createElement('img')
          tile.className = 'trunk-tile'
          tile.alt = ''
          tile.src = trunkArt
          tile.style.top = `${(i * tileH).toFixed(1)}px`
          tile.style.height = `${(tileH + 2).toFixed(1)}px`
          if (i % 2 === 1) tile.style.transform = 'scaleY(-1)'
          trunk.append(tile)
        }
        // The pictures are decoded already (decodeTree); new tiles still need a frame, so the tree waits for them.
        const shownTree = tree
        shownTree.style.visibility = 'hidden'
        void Promise.all(Array.from(trunk.querySelectorAll('img'), (img) => img.decode().catch(() => undefined))).then(() => {
          shownTree.style.visibility = ''
        })
      }
      if (branch) {
        branch.style.left = `${g.branch.left}px`
        branch.style.top = `${g.branch.top}px`
        branch.style.width = `${g.branch.width}px`
        branch.style.height = `${g.branch.height}px`
      }
      tree.dataset.size = sizeKey
    }
    const u = easeDur > 0 ? Math.min(1, (now - easeAt) / easeDur) : 1
    let driftU = 0
    if (climbPhase === 'sit' || climbPhase === 'liftoff') {
      seatNow = 0
      if (climbPhase === 'sit') setFlying(false)
    } else if (climbPhase === 'climb') {
      const target = plan.seats[Math.min(easeStep, plan.seats.length) - 1] ?? 0
      seatNow = easeFrom + (target - easeFrom) * easeInOut(u)
    } else if (climbPhase === 'over') {
      // Up to the hover first (feet just clear of the bark), then over the branch.
      seatNow = easeFrom + (plan.hover - easeFrom) * easeInOut(Math.min(1, u / 0.6))
      driftU = smooth(Math.max(0, (u - 0.6) / 0.4))
      if (u >= 1) {
        climbPhase = 'settle'
        phaseAt = now
        setFlying(false)
      }
    }
    if (climbPhase === 'settle') {
      driftU = 1
      const k = Math.min(1, (now - phaseAt) / 300)
      seatNow = plan.hover + (plan.branch - plan.hover) * k * k
      if (k >= 1) {
        climbPhase = 'landed'
        phaseAt = now
        onLanded()
      }
    }
    if (climbPhase === 'landed') {
      driftU = 1
      seatNow = plan.branch
    }
    const home = homeX + boxW / 2
    const drift = Math.min(boxW * 0.6, Math.max(0, g.seatX - home))
    const driftX = drift * driftU
    panX = (g.seatX - home - drift) * driftU
    const worldTop = boxTopAt(seatNow, logTop, boxH)
    const flying = climbPhase === 'climb' || climbPhase === 'over'
    // The camera only ever lifts (no bounce back while he drops onto the branch).
    camLift = Math.max(camLift, cameraLift(worldTop, boxH, topClear, flying, RISE))
    scene.scroll(camLift)
    // The tree sits in the scene's front layer, which scroll() already lifts with the camera: pan only.
    tree.style.transform = panX ? `translate3d(${(-panX).toFixed(1)}px, 0, 0)` : ''
    badge.dataset.phase = climbPhase
    badge.dataset.step = String(easeStep)
    riderY = worldTop + camLift
    riderX = homeX + driftX
    badge.style.top = `${riderY.toFixed(1)}px`
    badge.style.left = `${riderX.toFixed(1)}px`
  }

  /** Touchdown on the high branch: he still holds the bunch, then lets it go and cheers. */
  const onLanded = () => {
    if (!rig) return
    api.play('pop', 0.8)
    window.clearTimeout(holdTimer)
    const token = roundToken
    holdTimer = window.setTimeout(() => {
      if (!rig || token !== roundToken) return
      rig.setHold(false)
      window.setTimeout(() => {
        if (rig && token === roundToken) rig.fire('happy')
      }, 950)
    }, 1300)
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
    const hold = badge?.getBoundingClientRect()
    const climb = Boolean(specFor(state.level).climb)
    let left = 96
    if (hold && host && hold.width > 4) {
      if (climb) {
        // Right of the hanging monkey and his bunch.
        left = Math.max(120, (homeX ?? hold.left - host.left) + flyFigure(RISE).right * hold.width + 10)
      } else {
        // Right of the balloon in his hand.
        left = Math.max(96, hold.left - host.left + hold.width * heldReach().right + 8)
      }
    }
    const right = Math.max(left + 80, width - 10)
    const free = Math.max(72, right - left)
    return { left, right, free, size: bodySize(width, height, free), width, height }
  }

  /**
   * Lanes that fit right of the held balloon at full balloon size (64px, step 1.45): up to one more than
   * the level's lane count on a wide screen (more balloons in view), fewer on a narrow phone, where
   * balloons stack in the lanes instead. Never a lane over his balloon or off the edge.
   */
  const lanesThatFit = () => {
    const cap = specFor(state.level).cap
    const band = playBand()
    if (!band.width) return cap
    return Math.max(1, Math.min(cap + CROWD, 1 + Math.floor((band.right - band.left - 64) / (64 * 1.45))))
  }

  const sync = () => {
    if (!field || mode !== 'play') return
    const height = field.clientHeight
    placeSit()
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
      const x = balloon.boss ? band.width / 2 : origin + balloon.lane * step + graphic / 2 + sway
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
        // Upright: balloons sway sideways with the air, they do not spin; the string hangs straight down.
        if (face) face.style.transform = ''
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
      saveWin(stars)
    }
    api.play('cheer')
    const { preview } = announceNext()
    window.clearTimeout(winTimer)
    winTimer = window.setTimeout(() => {
      if (!dead && roundToken === token && mode === 'play') {
        api.onWin({
          stars,
          hideStars: true,
          next: true,
          previewHtml: preview,
          sticker: finished !== 12 && currentId !== 'climb',
        })
      }
    }, 420)
  }

  /** Keep the best stars on this level (by id) and open the next one. */
  const saveWin = (stars: number) => {
    const before = new Set(levels.open)
    levels = api.saveMonkeyLevelWin(currentId, stars)
    justUnlocked = levels.open.find((id) => !before.has(id)) ?? null
  }

  /** The next level's cue and its preview on the celebration card. */
  const announceNext = (): { preview: string } => {
    const next = nextLevel(currentId)
    if (!next) return { preview: '' }
    const def = levelDef(next)
    if (def.v3) {
      const upcoming = makeTarget(def.v3, Math.random)
      api.say(promptLine(upcoming))
      return { preview: previewMarkup(upcoming) }
    }
    api.say(def.cue)
    return { preview: `<span class="preview-balloon">${levelIcon(def)}</span>` }
  }

  /** A new Phase 1 level is done (they never fail): the same celebration as the v3 levels. */
  const finishModule = (stars: number) => {
    if (dead || celebrating || mode !== 'play') return
    celebrating = true
    const token = roundToken
    saveWin(stars)
    api.play('cheer')
    const { preview } = announceNext()
    window.clearTimeout(winTimer)
    winTimer = window.setTimeout(() => {
      if (!dead && roundToken === token && mode === 'play') api.onWin({ stars, hideStars: true, next: true, previewHtml: preview, sticker: true })
    }, 420)
  }

  const stopModule = () => {
    mod?.stop()
    mod = null
    if (root) delete root.dataset.module
  }

  /** Run one of the new levels (twins, track, pattern, steer) in its own module. */
  const startModule = (def: LevelDef) => {
    if (!root || dead) return
    stopModule()
    cancelAnimationFrame(raf)
    window.clearTimeout(retryTimer)
    window.clearTimeout(winTimer)
    window.clearTimeout(holdTimer)
    loop += 1
    roundToken += 1
    celebrating = false
    advancing = false
    ready = false
    mode = 'play'
    nodes.clear()
    field = null
    meter = null
    badge = null
    tree = null
    // The clearing stays mounted underneath (the level's own painting or sky covers it).
    scene?.el.querySelectorAll('.finale-tree').forEach((node) => node.remove())
    root.closest<HTMLElement>('.play-screen')?.querySelectorAll('.finale-tree').forEach((node) => node.remove())
    scene?.scroll(0)
    root.className = 'monkey-game'
    root.style.removeProperty('--rig-w')
    delete root.dataset.rigW
    root.replaceChildren()
    root.dataset.mode = 'play'
    root.dataset.module = def.module
    root.dataset.levelId = def.id
    root.dataset.level = String(LEVEL_LIST.indexOf(def) + 1)
    root.dataset.ready = 'no'
    const screen = root.closest<HTMLElement>('.play-screen')
    screen?.classList.remove('finale-climb')
    screen?.classList.add('layered')
    if (screen) screen.dataset.scene = def.scene
    if (!rig) rig = createRig('monkey', { className: 'sit', file: 'monkey-v4' })
    const mapButton = document.createElement('button')
    mapButton.type = 'button'
    mapButton.className = 'icon-btn open-map'
    mapButton.setAttribute('aria-label', 'Levels')
    mapButton.innerHTML = iconLevels
    mapButton.addEventListener('click', () => {
      if (celebrating) return
      api.play('ui')
      renderMap()
    })
    root.append(mapButton)
    const ctx: V4Context = {
      api,
      root,
      rig,
      def,
      firstTime: !played.has(def.id),
      finish: (stars) => finishModule(stars),
    }
    played.add(def.id)
    const make = { 'twins-rope': createTwins, 'track-banana': createTrack, pattern: createPattern, steer: createSteer }[def.module as 'steer']
    mod = make(ctx)
  }

  /** Decode what a level shows first (its scene, the finale tree, the monkey), before switching to it. */
  const prepareLevel = (def: LevelDef): Promise<unknown> => {
    const w = root?.clientWidth || window.innerWidth
    const h = root?.clientHeight || window.innerHeight
    const parts: Array<Promise<unknown>> = [warmImages(levelArt(def.scene, w, h), 'high')]
    if (def.scene === 'clearing') parts.push(preloadScene('monkey'))
    if (def.module === 'climb') parts.push(treeReady)
    if (rig) parts.push(atMost(rig.ready, 2500))
    return Promise.all(parts)
  }

  /** While a level plays (or the map shows), load the next levels' pictures in the background. */
  const warmAhead = (ids: LevelId[]) => {
    if (saveData()) return
    whenIdle(() => {
      if (dead || !root) return
      const w = root.clientWidth || window.innerWidth
      const h = root.clientHeight || window.innerHeight
      for (const id of ids) void warmImages(levelArt(levelDef(id).scene, w, h), 'low')
    })
  }

  let opening = 0
  /**
   * Open a level from the map (or Next / replay) by its id. The screen on show stays up until the
   * level's pictures are decoded, then the level fades in complete (a soft loader only after 1 s).
   */
  const openLevel = (id: LevelId) => {
    const token = ++opening
    const def = levelDef(id)
    let loader: HTMLElement | null = null
    const slow = window.setTimeout(() => {
      if (token !== opening || !root) return
      loader = document.createElement('div')
      loader.className = 'soft-loader'
      loader.setAttribute('aria-hidden', 'true')
      loader.innerHTML = '<i></i><i></i><i></i>'
      root.append(loader)
    }, 1000)
    void atMost(prepareLevel(def), 15000).then(() => {
      window.clearTimeout(slow)
      loader?.remove()
      if (dead || token !== opening || !root) return
      currentId = id
      if (def.v3) {
        stopModule()
        startLevel(def.v3)
        root.dataset.levelId = def.id
      } else startModule(def)
      fadeIn()
      const next = nextLevel(id)
      if (next) warmAhead([next])
    })
  }

  /** A short soft fade over the switch (the scene underneath stays put). */
  const fadeIn = () => {
    // The game's first screen (inside a screen still preparing) needs none: the screen switch fades it.
    if (!root || api.reducedMotion() || root.closest('.screen.preparing')) return
    root.classList.remove('mk-enter')
    void root.offsetWidth
    root.classList.add('mk-enter')
    const el = root
    window.setTimeout(() => el.classList.remove('mk-enter'), 140)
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
      // Emotion comes from the rig, never a scale effect: a gentle "oops" (hold_sad keeps the balloon).
      rig?.fire('sad')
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
      // hold_happy while he holds the balloon; on the finale the climb (rise) is the reaction.
      if (!specFor(state.level).climb) rig?.fire('happy')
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
        bunchCount = state.popped
        climbStep(state.popped)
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

  const applyScene = (id: SceneId) => {
    const screen = root?.closest<HTMLElement>('.play-screen')
    if (!screen) return
    // Levels keep their scene id (night glow and so on); every level is drawn on the layered clearing.
    screen.dataset.scene = id
    screen.classList.add('layered')
  }

  /**
   * The clearing, mounted once and kept for the map and every level (a new level never redraws it from
   * scratch, so it never flashes empty). On the play screen, behind the stage, so it stays up under the
   * celebration too. The finale's tree and camera are reset when another screen uses it.
   */
  const mountScene = () => {
    if (!root) return
    const host = root.closest<HTMLElement>('.play-screen') ?? root
    if (scene && scene.el.isConnected) {
      host.querySelectorAll('.finale-tree').forEach((node) => node.remove())
      scene.scroll(0)
      scene.layout()
      return
    }
    scene?.destroy()
    scene = mountLayeredScene(host, 'monkey')
  }

  const renderMap = () => {
    if (!root) return
    stopModule()
    mode = 'map'
    cancelAnimationFrame(raf)
    nodes.clear()
    field = null
    meter = null
    badge = null
    tree = null
    rig?.el.remove()
    levels = api.loadMonkeyLevels()
    root.className = 'monkey-game'
    root.style.removeProperty('--rig-w')
    delete root.dataset.rigW
    root.dataset.mode = 'map'
    root.replaceChildren()
    mountScene()
    root.closest<HTMLElement>('.play-screen')?.classList.add('layered')
    const map = document.createElement('div')
    map.className = 'level-map'
    map.dataset.count = String(LEVEL_LIST.length)
    const lastOpen = LEVEL_LIST.filter((def) => levels.open.includes(def.id)).pop()?.id
    LEVEL_LIST.forEach((def, i) => {
      const n = i + 1
      const locked = !levels.open.includes(def.id)
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'level-node'
      button.dataset.level = String(n)
      button.dataset.id = def.id
      if (def.v3) button.dataset.v3 = String(def.v3)
      const color = COLORS[(n - 1) % COLORS.length] ?? 'yellow'
      button.style.color = COLOR_HEX[color]
      if (locked) button.classList.add('locked')
      const done = (levels.stars[def.id] ?? 0) > 0
      if (done) button.classList.add('done')
      if (def.id === lastOpen) button.classList.add('current')
      if (def.id === justUnlocked) button.classList.add('just-unlocked')
      button.disabled = locked
      button.setAttribute('aria-label', locked ? `Level ${n}, locked` : `Level ${n}`)
      button.dataset.scene = def.v3 ? sceneFor(def.v3) : def.scene
      const mark = locked
        ? `<span class="lock">${iconLock}</span>`
        : done
          ? `<span class="node-done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`
          : ''
      button.innerHTML = `<span class="node-icon">${levelIcon(def)}</span><span class="node-num">${n}</span>${mark}`
      if (!locked) {
        button.addEventListener('click', () => {
          api.play('ui')
          openLevel(def.id)
        })
      }
      map.append(button)
    })
    root.append(map)
    warmAhead(levels.open)
    fadeIn()
  }

  const renderPlay = () => {
    if (!root) return
    mode = 'play'
    nodes.clear()
    root.className = 'monkey-game'
    root.style.removeProperty('--rig-w')
    delete root.dataset.rigW
    root.replaceChildren()
    mountScene()
    field = document.createElement('div')
    field.className = 'field'
    const hold = document.createElement('button')
    hold.type = 'button'
    badge = hold
    badge.className = 'hold target-badge seated'
    const climbing = Boolean(specFor(state.level).climb)
    const pose = document.createElement('span')
    pose.className = 'mascot-pose'
    if (!rig) rig = createRig('monkey', { className: 'sit', file: 'monkey-v4' })
    pose.append(rig.el)
    badge.append(pose)
    badge.addEventListener('click', () => {
      api.play('ui')
      api.say(promptLine(state.target))
      // hold_tap keeps the balloon in his fist (monkey.riv v3); the rig ignores it while he flies.
      rig?.fire('tap')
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
      window.clearTimeout(holdTimer)
      renderMap()
    })
    root.dataset.level = String(state.level)
    root.dataset.scene = state.target.scene ?? sceneFor(state.level)
    root.dataset.round = String(roundToken)
    root.dataset.mode = 'play'
    root.dataset.ready = 'no'
    root.classList.toggle('climb', climbing)
    root.closest('.play-screen')?.classList.toggle('finale-climb', climbing)
    tree = null
    if (climbing && scene) {
      // One tree: the branch grows out of the trunk and they always move together.
      tree = document.createElement('div')
      tree.className = 'finale-tree'
      tree.innerHTML = `<span class="climb-trunk"></span><img class="climb-branch" alt="" src="${branchArt}" />`
      // In front of the scene, so the target branch reads as near and reachable.
      frontSlot(scene).append(tree)
      // Monkey and tree appear together: hold him back until the tree pictures are decoded and laid out.
      badge.style.visibility = 'hidden'
      const token = roundToken
      void treeReady.then(() => {
        if (dead || token !== roundToken || !badge) return
        placeClimb()
        badge.style.visibility = ''
      })
    }
    applyScene(state.target.scene ?? sceneFor(state.level))
    root.append(field, badge, meter, mapButton)
    heldKey = ''
    paintChrome()
    placeSit()
    if (climbing) placeClimb()
  }

  /** Before the round starts (the hello wave), keep him and the tree placed through resizes. */
  const holdStill = (token: number) => {
    if (dead || token !== roundToken || ready || mode !== 'play') return
    if (specFor(state.level).climb) placeClimb()
    else placeSit()
    layoutMeter()
    requestAnimationFrame(() => holdStill(token))
  }

  const beginPlay = () => {
    if (!root || !field) return
    const token = roundToken
    if (rig && !rigGreeted) {
      // First time he appears: a wave hello, then he raises the balloon and the round starts.
      rigGreeted = true
      rig.setHold(false)
      holdStill(token)
      // If the rig is slow to load, skip the hello: the round must never wait on the animation.
      const loaded = Promise.race([rig.ready.then(() => true), new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 2500))])
      void loaded.then((ok) => {
        if (dead || token !== roundToken) return
        if (!ok || rig?.el.dataset.ready !== 'yes') {
          beginPlay()
          return
        }
        rig?.fire('greet')
        window.clearTimeout(holdTimer)
        holdTimer = window.setTimeout(() => {
          if (dead || token !== roundToken) return
          // The finale starts empty-handed: the first balloon goes into his hand.
          if (!specFor(state.level).climb) rig?.setHold(true)
          window.setTimeout(() => {
            if (!dead && token === roundToken && mode === 'play') beginPlay()
          }, 650)
        }, 2250)
      })
      return
    }
    if (specFor(state.level).climb) {
      rig?.setFlying(false)
      rig?.setHold(false)
    } else rig?.setHold(true)
    state = fitLanes(state, lanesThatFit())
    ready = true
    root.dataset.ready = 'yes'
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
    seatNow = 0
    easeFrom = 0
    easeStep = 0
    easeDur = 0
    camLift = 0
    window.clearTimeout(liftTimer)
    climbPhase = 'sit'
    riderY = 0
    riderX = 0
    homeX = null
    homeY = null
    panX = 0
    window.clearTimeout(holdTimer)
    bunchCount = 0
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
    const lanes = lanesThatFit()
    state = ensureDecoy(ensureAnchor(tick(fitLanes(state, lanes), dt * speed, Math.random, lanes)))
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
      // Build the monkey and decode the finale tree now, so neither pops in after the level appears.
      rig = createRig('monkey', { className: 'sit', file: 'monkey-v4' })
      treeReady = decodeTree()
      // From the hub, the monkey opens the level map; the child picks a level.
      renderMap()
    },
    unmount() {
      dead = true
      stopModule()
      window.clearTimeout(retryTimer)
      window.clearTimeout(introTimer)
      window.clearTimeout(winTimer)
      window.clearTimeout(holdTimer)
      window.clearTimeout(dwellTimer)
      cancelAnimationFrame(raf)
      nodes.clear()
      rig?.destroy()
      rig = null
      scene?.destroy()
      scene = null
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
      if (levelDef(currentId).v3) startLevel(level, state.target)
      else openLevel(currentId)
    },
  }
}

function outlineSvg() {
  return `<svg viewBox="0 0 100 132" aria-hidden="true"><path d="M50 6C76 6 92 30 92 54C92 84 72 102 50 110C28 102 8 84 8 54C8 30 24 6 50 6Z" fill="#fffaf2" stroke="#6a4632" stroke-width="5"/><ellipse cx="36" cy="38" rx="10" ry="14" fill="#fff" opacity=".9" transform="rotate(-18 36 38)"/><path d="M43 110h14l-7 8z" fill="#6a4632"/><path d="M50 118v10" stroke="#6a4632" stroke-width="4" stroke-linecap="round"/></svg>`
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

/** Map icons: v3's for the levels it runs, new ones for the new verbs. */
function levelIcon(def: LevelDef): string {
  // The pop levels show what they ask for: a red balloon (colour), a blue star (shape); the climb keeps its icon.
  if (def.id === 'pop-colour') return challengeIcon(2)
  if (def.id === 'pop-shape') return challengeIcon(3)
  if (def.v3) return challengeIcon(def.v3)
  const svg = (body: string) => `<svg viewBox="0 0 80 80" aria-hidden="true">${body}</svg>`
  if (def.module === 'twins-rope') {
    return svg(`<circle cx="22" cy="30" r="14" fill="#ff4b5c"/><circle cx="58" cy="30" r="14" fill="#ff4b5c"/>
      <path d="M22 46 Q40 66 58 46" fill="none" stroke="#e2a83a" stroke-width="5" stroke-linecap="round"/>`)
  }
  if (def.module === 'track-banana') {
    return svg(`<circle cx="26" cy="34" r="16" fill="#ff4b5c"/><circle cx="56" cy="34" r="16" fill="#ff4b5c" opacity=".45"/>
      <path d="M50 30c4 8 10 10 14 8-2 6-10 8-16 0z" fill="#ffd23a"/>`)
  }
  if (def.module === 'pattern') {
    return svg(`<path d="M6 22 Q40 34 74 22" fill="none" stroke="#c9b38a" stroke-width="3"/>
      <circle cx="16" cy="38" r="9" fill="#ff4b5c"/><circle cx="34" cy="42" r="9" fill="#3aa0ff"/><circle cx="52" cy="42" r="9" fill="#ff4b5c"/>
      <circle cx="68" cy="38" r="9" fill="none" stroke="#e0b84a" stroke-width="3" stroke-dasharray="4 3"/>`)
  }
  return svg(`<path d="M8 50h26" stroke="#8a5a32" stroke-width="7" stroke-linecap="round"/><path d="M46 30h26" stroke="#8a5a32" stroke-width="7" stroke-linecap="round"/>
    <circle cx="40" cy="20" r="9" fill="#3aa0ff"/><circle cx="31" cy="24" r="8" fill="#ff4b5c"/><circle cx="49" cy="25" r="8" fill="#ffd23a"/>
    <path d="M40 30v22" stroke="#7a4a28" stroke-width="2"/><circle cx="40" cy="58" r="8" fill="#a8733f"/>`)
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
