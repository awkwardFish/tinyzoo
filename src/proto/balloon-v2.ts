import './balloon-v2.css'
import { AudioEngine } from '../audio/engine.ts'
import { SCENE_SRC } from '../assets/scenes.ts'
import floatUrl from '../assets/proto/proto-float.webp'
import cheerUrl from '../assets/proto/proto-cheer.webp'
import giggleUrl from '../assets/proto/proto-giggle.webp'
import bonkUrl from '../assets/proto/proto-bonk.webp'
import slipUrl from '../assets/proto/proto-slip.webp'
import danceUrl from '../assets/proto/proto-dance.webp'
import shrugUrl from '../assets/proto/proto-shrug.webp'
import birdUrl from '../assets/proto/proto-bird.webp'
import frogUrl from '../assets/proto/proto-frog.webp'
import chuteUrl from '../assets/proto/proto-chute.webp'
import starsUrl from '../assets/proto/proto-stars.webp'
import butterflyUrl from '../assets/proto/proto-butterfly.webp'
import fishUrl from '../assets/proto/proto-fish.webp'
import oopsUrl from '../assets/proto/proto-oops.webp'
import sitUrl from '../assets/proto/proto-sit.webp'
import branchUrl from '../assets/proto/proto-branch.webp'

/** Level 1 of the v2 pacing table: 8 pops, 14s to cross one screen, 2 in the sky. */
const GOAL = 8
const CROSS = 14
const REACT_MS = 1500
/** Critically damped rise. One step settles in about 0.6s, and velocity carries into the next tap. */
const RISE_OMEGA = 8.2
const CAM_OMEGA = 3.1

const POSE = {
  float: floatUrl,
  cheer: cheerUrl,
  giggle: giggleUrl,
  bonk: bonkUrl,
  slip: slipUrl,
  dance: danceUrl,
  shrug: shrugUrl,
  oops: oopsUrl,
  sit: sitUrl,
} as const

const GAG = {
  bird: birdUrl,
  frog: frogUrl,
  chute: chuteUrl,
  stars: starsUrl,
  butterfly: butterflyUrl,
  fish: fishUrl,
} as const

type PoseName = keyof typeof POSE
type GagName = keyof typeof GAG

const OTHERS = ['#ffd23a', '#3aa0ff', '#3dce5a', '#ff8a2a', '#b06bff']
const MATCH = '#ff4b5c'

/** Pinch at the top of the raised arm, as a fraction of that pose's picture. */
const PAW: Record<PoseName, { x: number; y: number }> = {
  float: { x: 0.68, y: 0.04 },
  cheer: { x: 0.84, y: 0.04 },
  giggle: { x: 0.785, y: 0.045 },
  bonk: { x: 0.74, y: 0.04 },
  slip: { x: 0.73, y: 0.045 },
  dance: { x: 0.8, y: 0.07 },
  shrug: { x: 0.12, y: 0.08 },
  oops: { x: 0.67, y: 0.02 },
  sit: { x: 0.5, y: 0.2 },
}

const ASPECT: Record<PoseName, number> = {
  float: 615 / 947,
  cheer: 710 / 881,
  giggle: 709 / 797,
  bonk: 706 / 947,
  slip: 782 / 913,
  dance: 731 / 900,
  shrug: 670 / 883,
  oops: 710 / 1107,
  sit: 729 / 987,
}

const CONE = (25 * Math.PI) / 180
const BUNCH_CAP = 6
/** Preferred string angle, in degrees from straight up, for each balloon in the bouquet. */
const PREFER_DEG = [0, -20, 20, -10, 10, 0]

interface Metrics {
  w: number
  h: number
  wide: boolean
  short: number
  hud: number
  monkeyH: number
  pawX: number
  restTop: number
  maxRise: number
  /** How far the bunch may lead the paw during the lift, in px. */
  lead: number
  /** Top of a full bouquet above the paw, in px. */
  stack: number
  balloon: number
  lanes: number[]
  /** Same pixel step for every correct pop and every wrong-tap sink. */
  step: number
  branchW: number
  branchH: number
  branchTop: number
}

function bunchSize(index: number, sky: number) {
  // On a laptop the sky balloons are large, so the bunch stays about 70% of that size.
  if (sky > 110) return sky * (0.66 + (index % 3) * 0.03)
  return sky * Math.min(0.62, 0.5 + index * 0.03)
}

const clusterCache = new Map<string, Array<{ x: number; y: number; size: number }>>()

/** Balloons packed into the upward cone, closest to the paw first, so the bouquet stays short. */
function cluster(count: number, sky: number) {
  const key = `${count}:${Math.round(sky)}`
  const cached = clusterCache.get(key)
  if (cached) return cached
  const placed: Array<{ x: number; y: number; size: number }> = []
  for (let i = 0; i < count; i++) {
    const size = bunchSize(i, sky)
    const rad = size / 2
    const prefer = PREFER_DEG[i] ?? 0
    let best: { x: number; y: number; size: number; score: number } | null = null
    for (let deg = prefer - 12; deg <= prefer + 12; deg += 2) {
      if (Math.abs(deg) > 20) continue
      const ang = (deg * Math.PI) / 180
      for (let dist = 16; dist < 900; dist += 3) {
        const kx = Math.sin(ang) * dist
        const ky = -Math.cos(ang) * dist
        if (Math.atan2(Math.abs(kx), dist) > CONE + 0.001) continue
        const cx = kx
        const cy = ky - rad
        let clear = true
        for (const other of placed) {
          const need = rad + other.size / 2 + 8
          // The hit test uses the square element, so a circle gap is not enough.
          if (Math.abs(cx - other.x) < need && Math.abs(cy - other.y) < need) {
            clear = false
            break
          }
        }
        if (!clear) continue
        const score = dist + Math.abs(deg - prefer) * 0.8
        if (!best || score < best.score) best = { x: cx, y: cy, size, score }
        break
      }
    }
    if (!best) {
      let dist = 16 + i * size
      for (let guard = 0; guard < 40; guard++) {
        const cy = -dist - rad
        let clear = true
        for (const other of placed) {
          const need = rad + other.size / 2 + 8
          if (Math.abs(0 - other.x) < need && Math.abs(cy - other.y) < need) clear = false
        }
        if (clear) {
          best = { x: 0, y: cy, size, score: dist }
          break
        }
        dist += size * 0.55
      }
    }
    if (best) placed.push({ x: best.x, y: best.y, size: best.size })
  }
  clusterCache.set(key, placed)
  return placed
}

function bunchBounds(count: number, sky: number) {
  const placed = cluster(count, sky)
  let above = 48
  let left = 18
  let right = 18
  for (const bit of placed) {
    above = Math.max(above, -(bit.y - bit.size / 2))
    left = Math.max(left, -(bit.x - bit.size / 2))
    right = Math.max(right, bit.x + bit.size / 2)
  }
  return { above, left, right }
}

interface SkyBalloon {
  id: number
  lane: number
  y: number
  match: boolean
  el: HTMLButtonElement
  body: HTMLElement
  leaving?: boolean
}

interface Beat {
  t: number
  kind: 'pop' | 'wrong' | 'lift'
  gag?: GagName
  pose?: PoseName
}

function balloonSvg(id: string): string {
  const body = 'M50 4C78 4 94 32 94 62C94 98 72 116 50 124C28 116 6 98 6 62C6 32 22 4 50 4Z'
  return `<svg viewBox="0 0 100 128" aria-hidden="true">
    <defs>
      <clipPath id="${id}"><path d="${body}"/></clipPath>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".55"/>
        <stop offset=".45" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".18"/>
      </linearGradient>
      <radialGradient id="${id}h" cx="32%" cy="30%" r="48%">
        <stop offset="0" stop-color="#fff" stop-opacity=".95"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <path d="${body}" fill="currentColor"/>
    <path d="${body}" fill="url(#${id}s)"/>
    <ellipse cx="34" cy="42" rx="14" ry="22" fill="url(#${id}h)" transform="rotate(-18 34 42)"/>
    <path d="M44 116 L50 128 L56 116 Z" fill="#c4843a"/>
  </svg>`
}

function measure(stage: HTMLElement): Metrics {
  const w = stage.clientWidth
  const h = stage.clientHeight
  const wide = w / h > 1
  const short = Math.min(w, h)
  const hud = Math.round(Math.min(108, Math.max(wide ? 72 : 84, short * 0.09)))
  // Big screens keep the monkey a real share of the height, not a phone sprite lost in the corner.
  const monkeyH = Math.round(wide ? h * 0.4 : short * 0.4)
  const footGap = wide ? 8 : 12
  const restTop = h - footGap - monkeyH
  const host = stage.getBoundingClientRect()
  const buttons = Array.from(stage.querySelectorAll<HTMLElement>('[data-hit="hud"]'), (el) => el.getBoundingClientRect())
  const laidOut = buttons.some((box) => box.width > 8)
  const leftEdge = laidOut ? Math.min(...buttons.map((box) => box.right)) - host.left : wide ? 88 : 96
  const rightEdge = laidOut ? Math.max(...buttons.map((box) => box.left)) - host.left : w - (wide ? 88 : 96)
  // Shrug points across the sky on purpose, so the lanes clear every other pose and let that hand aim at the balloon.
  const reach = Math.max(
    ...((Object.keys(PAW) as PoseName[])
      .filter((name) => name !== 'shrug')
      .map((name) => monkeyH * ASPECT[name] * (1 - PAW[name].x))),
  )
  // About 25% larger than the old short*0.154 sky balloons, and the same fraction on a laptop.
  let balloon = short * 0.192
  let pawX = leftEdge + 80
  let lanes = [0, 1]
  let bounds = bunchBounds(BUNCH_CAP, balloon)
  for (let pass = 0; pass < 2; pass++) {
    bounds = bunchBounds(BUNCH_CAP, balloon)
    const minPaw = leftEdge + 14 + bounds.left
    const maxPaw = rightEdge - 14 - bounds.right
    pawX = minPaw <= maxPaw ? minPaw : (leftEdge + rightEdge) / 2
    const laneStart = wide ? Math.max(pawX + reach + 20, w * 0.36) : pawX + reach + 16
    const laneSpacing = Math.max(balloon * 1.15, w - laneStart - 12) / 2
    const fit = Math.max(short * 0.15, (laneSpacing - 8) / 1.02)
    balloon = Math.min(short * 0.192, fit)
    lanes = [0, 1].map((i) => laneStart + laneSpacing * (i + 0.5) - balloon / 2)
  }
  const branchW = Math.min(w * 0.78, monkeyH * 2.55)
  const branchH = branchW * (268 / 1178)
  const branchTop = hud + Math.round(short * 0.09)
  const pawRest = restTop + 0.04 * monkeyH
  const goalPaw = branchTop + branchH * 0.46
  const goalRise = Math.max(GOAL * 28, pawRest - goalPaw)
  const step = Math.round(goalRise / GOAL)
  const spare = Math.max(88, pawRest - bounds.above - 8)
  const lead = Math.min(48, Math.max(16, spare * 0.08))
  const maxRise = goalRise
  return {
    w, h, wide, short, hud, monkeyH, pawX, restTop, maxRise, lead, stack: bounds.above,
    balloon, lanes, step, branchW, branchH, branchTop,
  }
}

function portraitBeats(): Beat[] {
  return [
    { t: 2600, kind: 'pop', gag: 'bird', pose: 'cheer' },
    { t: 7200, kind: 'pop', gag: 'frog', pose: 'giggle' },
    { t: 11200, kind: 'wrong', pose: 'shrug' },
    { t: 15800, kind: 'pop', gag: 'chute', pose: 'slip' },
    { t: 20600, kind: 'pop', gag: 'stars', pose: 'dance' },
    { t: 25400, kind: 'pop', gag: 'butterfly', pose: 'cheer' },
    { t: 30200, kind: 'pop', gag: 'fish', pose: 'bonk' },
    { t: 35200, kind: 'lift' },
  ]
}

function landBeats(): Beat[] {
  return [
    { t: 1800, kind: 'pop', gag: 'bird', pose: 'cheer' },
    { t: 6200, kind: 'wrong', pose: 'shrug' },
    { t: 10400, kind: 'pop', gag: 'frog', pose: 'giggle' },
    { t: 15000, kind: 'pop', gag: 'stars', pose: 'dance' },
    { t: 19200, kind: 'lift' },
  ]
}

export function mountBalloonV2(root: HTMLElement) {
  const audio = new AudioEngine()
  const reel = new URLSearchParams(location.search).get('reel') === '1'
  root.replaceChildren()

  const stage = document.createElement('div')
  stage.className = 'proto-v2'
  stage.dataset.proto = 'balloon-v2'
  stage.dataset.cross = String(CROSS)
  stage.dataset.cap = '2'
  stage.dataset.goal = String(GOAL)

  const world = document.createElement('div')
  world.className = 'world'
  const skyBeach = document.createElement('img')
  skyBeach.className = 'sky beach'
  skyBeach.alt = ''
  const skyJungle = document.createElement('img')
  skyJungle.className = 'sky jungle'
  skyJungle.alt = ''
  const ground = document.createElement('div')
  ground.className = 'ground'
  const groundImg = document.createElement('img')
  groundImg.alt = ''
  ground.append(groundImg)
  world.append(skyBeach, skyJungle, ground)

  const hud = document.createElement('div')
  hud.className = 'hud'
  const back = document.createElement('button')
  back.className = 'round'
  back.type = 'button'
  back.dataset.hit = 'hud'
  back.setAttribute('aria-label', 'Back')
  back.textContent = '←'
  const levels = document.createElement('button')
  levels.className = 'round'
  levels.type = 'button'
  levels.dataset.hit = 'hud'
  levels.setAttribute('aria-label', 'Levels')
  levels.textContent = '••'
  hud.append(back, levels)

  const actor = document.createElement('div')
  actor.className = 'actor'
  const poseWrap = document.createElement('div')
  poseWrap.className = 'pose-wrap'
  const pose = document.createElement('img')
  pose.className = 'pose'
  pose.alt = ''
  pose.src = POSE.sit
  pose.dataset.hit = 'monkey'
  pose.dataset.pose = 'sit'
  const pawEl = document.createElement('i')
  pawEl.className = 'paw'
  pawEl.dataset.paw = 'float'
  poseWrap.append(pose, pawEl)
  actor.append(poseWrap)

  const branch = document.createElement('img')
  branch.className = 'branch high'
  branch.alt = ''
  branch.src = branchUrl
  const lowBranch = document.createElement('img')
  lowBranch.className = 'branch low'
  lowBranch.alt = ''
  lowBranch.src = branchUrl

  const leashes = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  leashes.setAttribute('class', 'leashes')
  const balloonsHost = document.createElement('div')
  const gags = document.createElement('div')
  const bits = document.createElement('div')
  bits.className = 'bits'
  const stringEnds = document.createElement('div')
  stage.append(world, lowBranch, branch, balloonsHost, actor, leashes, stringEnds, gags, bits, hud)
  root.append(stage)

  let pops = 0
  let steps = 0
  let targetRise = 0
  let rise = 0
  let riseVel = 0
  let stepNow = 48
  let stepLocked = 0
  let bunchLead = 0
  let swayNow = 0
  let flipNow = 1
  let camera = 0
  let camVel = 0
  let branchY = -300
  let branchVel = 0
  let phase: 'play' | 'arrive' | 'letgo' | 'sit' | 'card' | 'map' = 'play'
  let sitAt = 0
  let pointAt = 0
  let poseUntil = Number.POSITIVE_INFINITY
  let said = false
  let beatI = 0
  let colorN = 0
  let idN = 1
  let last = performance.now()
  const t0 = last
  const balloons: SkyBalloon[] = []
  const beats = () => (measure(stage).wide ? landBeats() : portraitBeats())
  let wideLocked = false
  let reelWide = false
  stage.dataset.phase = 'play'

  interface Held {
    el: HTMLElement
    body: HTMLElement
    end: HTMLElement
    line: SVGPathElement
    x: number
    y: number
    vx: number
    vy: number
    color: string
    joined: boolean
    age: number
  }
  const held: Held[] = []
  const freed: Held[] = []
  interface LiveGag {
    kind: GagName
    el: HTMLElement
    t: number
    dur: number
    leaving: boolean
    leave: number
    x: number
    y: number
    size: number
    nudgeX: number
    nudgeY: number
  }
  const liveGags: LiveGag[] = []
  let queuedGag: { name: GagName; x: number; y: number } | null = null

  function paintLayers(wide: boolean) {
    skyJungle.src = wide ? SCENE_SRC.monkeyLand : SCENE_SRC.monkey
    skyBeach.src = wide ? SCENE_SRC.beachLand : SCENE_SRC.beach
    groundImg.src = skyJungle.src
  }

  function currentPose(): PoseName {
    const name = pose.dataset.pose
    if (name && name in PAW) return name as PoseName
    return 'float'
  }

  function placePaw() {
    const name = currentPose()
    const anchor = PAW[name]
    pawEl.dataset.paw = name
    pawEl.style.left = `${anchor.x * 100}%`
    pawEl.style.top = `${anchor.y * 100}%`
  }

  function makeHeld(color: string, x: number, y: number): Held {
    const el = document.createElement('div')
    el.className = 'held'
    const body = document.createElement('span')
    body.className = 'body'
    body.style.color = color
    body.innerHTML = balloonSvg(`held${idN++}`)
    el.append(body)
    const end = document.createElement('i')
    end.className = 'string-end'
    end.dataset.stringEnd = '1'
    const hostNow = stage.getBoundingClientRect()
    const pawNow = pawEl.getBoundingClientRect()
    end.style.left = `${pawNow.left + pawNow.width / 2 - hostNow.left}px`
    end.style.top = `${pawNow.top + pawNow.height / 2 - hostNow.top}px`
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    line.setAttribute('fill', 'none')
    line.setAttribute('stroke', '#7a4a28')
    line.setAttribute('stroke-width', '2.4')
    line.setAttribute('stroke-linecap', 'round')
    leashes.append(line)
    stage.append(el, end)
    return { el, body, end, line, x, y, vx: 0, vy: 0, color, joined: false, age: 0 }
  }

  function spawn(lane: number, y: number) {
    const match = lane === 0
    const color = match ? MATCH : OTHERS[colorN++ % OTHERS.length]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'sky-balloon'
    button.dataset.lane = String(lane)
    button.setAttribute('aria-label', match ? 'Red balloon' : 'Other balloon')
    const body = document.createElement('span')
    body.className = 'body'
    body.dataset.hit = 'balloon'
    body.dataset.match = match ? 'yes' : 'no'
    body.style.color = color
    body.innerHTML = balloonSvg(`sky${idN}`)
    const twine = document.createElement('i')
    twine.className = 'twine'
    button.append(body, twine)
    const item: SkyBalloon = { id: idN++, lane, y, match, el: button, body }
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault()
      event.stopPropagation()
      unlock()
      if (item.match) pop(item)
      else miss(item)
    })
    balloonsHost.append(button)
    balloons.push(item)
  }

  function unlock() {
    audio.unlock()
    if (!said) {
      said = true
      audio.say('Find the red one!')
    }
  }

  function playGag(name: GagName) {
    audio.play('pop', 1 + pops * 0.03)
    if (name === 'bird') {
      audio.play('chime')
      window.setTimeout(() => audio.play('happy', 1.15), 280)
    } else if (name === 'frog') {
      audio.play('boing')
      window.setTimeout(() => audio.play('boop'), 260)
    } else if (name === 'chute') {
      audio.play('special')
    } else if (name === 'stars') {
      audio.play('gold')
    } else if (name === 'butterfly') {
      audio.play('happy')
      window.setTimeout(() => audio.play('chime', 1.2), 240)
    } else {
      audio.play('cheer')
      window.setTimeout(() => audio.play('pop', 1.45), 180)
    }
  }

  function spawnGag(name: GagName, ax: number, ay: number) {
    const m = measure(stage)
    const size = Math.round(m.short * (name === 'fish' || name === 'stars' ? 0.16 : 0.22))
    const gag = document.createElement('div')
    gag.className = `gag ${name}`
    gag.dataset.surprise = name
    gag.style.width = `${size}px`
    gag.style.height = `${size}px`
    gag.style.left = `${ax - size / 2}px`
    gag.style.top = `${ay - size / 2}px`
    const img = document.createElement('img')
    img.alt = ''
    img.src = GAG[name]
    img.dataset.surprise = name
    gag.append(img)
    gags.append(gag)
    liveGags.push({
      kind: name, el: gag, t: 0, dur: 2.05, leaving: false, leave: 0,
      x: ax, y: ay, size, nudgeX: 0, nudgeY: 0,
    })
  }

  function showGag(name: GagName, anchor: DOMRect) {
    const host = stage.getBoundingClientRect()
    const m = measure(stage)
    const ax = anchor.left - host.left + anchor.width / 2
    const ay = anchor.top - host.top - m.balloon * 0.2
    if (liveGags.length > 0) {
      for (const gag of liveGags) gag.leaving = true
      queuedGag = { name, x: ax, y: ay }
      return
    }
    spawnGag(name, ax, ay)
  }

  function setPose(name: PoseName, hold = REACT_MS) {
    pose.src = POSE[name]
    pose.dataset.pose = name
    poseWrap.classList.remove('react')
    void poseWrap.offsetWidth
    if (name !== 'float') poseWrap.classList.add('react')
    poseUntil = performance.now() + hold
    if (name !== 'shrug') actor.dataset.flip = '0'
    stage.dataset.moment = name
    placePaw()
  }

  function syncTarget(m: Metrics) {
    const button = stage.querySelector<HTMLElement>('[data-hit="hud"]')
    if (stepLocked === 0 && (button?.getBoundingClientRect().width ?? 0) > 8) stepLocked = m.step
    const step = stepLocked || m.step
    stepNow = step
    targetRise = steps * step
    stage.dataset.steps = String(steps)
    stage.dataset.step = step.toFixed(1)
    stage.dataset.target = targetRise.toFixed(1)
    stage.dataset.held = String(held.filter((bit) => bit.joined).length)
  }

  function climb(dir: 1 | -1) {
    const next = dir > 0 ? steps + 1 : Math.max(0, steps - 1)
    if (next === steps) return
    steps = next
    // A correct tap never inherits downward speed. A wrong tap never keeps climbing.
    riseVel = dir > 0 ? Math.max(0, riseVel) : Math.min(0, riseVel)
    syncTarget(measure(stage))
    if (!reel && phase === 'play' && steps >= GOAL) {
      phase = 'arrive'
      pointAt = 0
      stage.dataset.phase = 'arrive'
    }
  }

  function pop(item: SkyBalloon, gag?: GagName, face?: PoseName) {
    if (phase !== 'play') return
    const order: GagName[] = ['bird', 'frog', 'chute', 'stars', 'butterfly', 'fish']
    const faces: PoseName[] = ['cheer', 'giggle', 'slip', 'dance', 'cheer', 'bonk']
    const name = gag ?? order[pops % order.length]
    const reaction = face ?? faces[pops % faces.length]
    const rect = item.body.getBoundingClientRect()
    const host = stage.getBoundingClientRect()
    const fromX = rect.left - host.left + rect.width / 2
    const fromY = rect.top - host.top + rect.height / 2
    item.el.remove()
    const index = balloons.indexOf(item)
    if (index >= 0) balloons.splice(index, 1)
    pops += 1
    climb(1)
    if (held.length < BUNCH_CAP) held.push(makeHeld(MATCH, fromX, fromY))
    setPose(reaction, REACT_MS)
    showGag(name, rect)
    playGag(name)
    stage.dataset.pops = String(pops)
  }

  function pointAtMatch() {
    setPose('shrug', REACT_MS)
    const match = balloons.find((balloon) => balloon.match)
    if (!match) return
    const balloonBox = match.body.getBoundingClientRect()
    const actorBox = actor.getBoundingClientRect()
    const balloonX = balloonBox.left + balloonBox.width / 2
    const actorX = actorBox.left + actorBox.width / 2
    actor.dataset.flip = balloonX < actorX ? '1' : '0'
    match.el.classList.remove('hint')
    void match.el.offsetWidth
    match.el.classList.add('hint')
  }

  function miss(item: SkyBalloon) {
    if (phase !== 'play') return
    audio.play('boop', 0.62)
    item.el.classList.remove('wobble')
    void item.el.offsetWidth
    item.el.classList.add('wobble')
    const caught = held.filter((bit) => bit.joined)
    const lost = caught[caught.length - 1]
    if (lost) {
      puff(lost)
      climb(-1)
    }
    setPose('oops', 1100)
    pointAt = performance.now() + 780
  }

  function placeBalloon(item: SkyBalloon, m: Metrics) {
    item.el.style.width = `${m.balloon}px`
    item.body.style.height = `${m.balloon}px`
    item.el.style.transform = `translate3d(${m.lanes[item.lane]}px, ${item.y}px, 0)`
  }

  function ensureSky(m: Metrics) {
    if (phase !== 'play') return
    for (const lane of [0, 1]) {
      if (balloons.some((item) => item.lane === lane)) continue
      const other = balloons[0]
      // Replacements always rise in from below the screen, so they never appear on a surprise.
      const start = other ? m.h + m.balloon + 24 : m.h * (lane === 0 ? 0.32 : 0.7)
      spawn(lane, start)
    }
  }

  function springToward(pos: number, vel: number, target: number, dt: number, omega: number) {
    const err = target - pos
    const accel = omega * omega * err - 2 * omega * vel
    const nextVel = vel + accel * dt
    let next = pos + nextVel * dt
    if (err >= 0 && next > target) next = target
    if (err < 0 && next < target) next = target
    return { pos: next, vel: nextVel }
  }

  function frame(now: number) {
    const dt = Math.min(0.034, (now - last) / 1000)
    last = now
    const m = measure(stage)
    if (!wideLocked) {
      wideLocked = true
      reelWide = m.wide
      paintLayers(m.wide)
    }
    syncTarget(m)
    const rising = targetRise >= rise - 0.01
    const moved = springToward(rise, riseVel, targetRise, dt, RISE_OMEGA)
    riseVel = moved.vel
    if (rising && moved.pos < rise) {
      riseVel = Math.max(0, riseVel)
    } else if (!rising && moved.pos > rise) {
      riseVel = Math.min(0, riseVel)
    } else {
      rise = Math.max(0, moved.pos)
    }
    if (rising && rise > targetRise) rise = targetRise
    if (!rising && rise < targetRise) rise = targetRise
    stage.dataset.rise = rise.toFixed(2)

    const cam = springToward(camera, camVel, rise, dt, CAM_OMEGA)
    camera = cam.pos
    camVel = cam.vel
    bunchLead += (0 - bunchLead) * (1 - Math.exp(-dt * 2))
    const progress = m.maxRise > 0 ? rise / m.maxRise : 0
    const highIn = phase !== 'play' || progress > 0.62
    const branchGoal = highIn ? m.branchTop : -m.branchH - 80
    const branched = springToward(branchY, branchVel, branchGoal, dt, 3.4)
    branchY = branched.pos
    branchVel = branched.vel
    branch.style.width = `${m.branchW}px`
    branch.style.height = `${m.branchH}px`
    branch.style.left = `${m.pawX - m.branchW * 0.42}px`
    branch.style.top = `${branchY}px`
    branch.style.opacity = highIn ? '1' : '0'
    const lowTop = m.restTop + m.monkeyH * 0.62 + camera * 0.82
    lowBranch.style.width = `${m.branchW * 0.92}px`
    lowBranch.style.height = `${m.branchH * 0.92}px`
    lowBranch.style.left = `${m.pawX - m.branchW * 0.46}px`
    lowBranch.style.top = `${lowTop}px`
    lowBranch.style.opacity = lowTop > m.h - 8 ? '0' : '1'

    const fade = Math.min(1, Math.max(0, rise / (m.maxRise * 0.85)))
    skyBeach.style.opacity = String(fade)
    skyJungle.style.opacity = String(1 - fade * 0.35)
    skyJungle.style.transform = 'translate3d(0, 0, 0)'
    skyBeach.style.transform = 'translate3d(0, 0, 0)'
    ground.style.transform = `translate3d(0, ${camera * 0.82}px, 0)`
    ground.style.opacity = String(1 - fade * 0.9)

    if (phase === 'arrive' && rise > targetRise - 10) beginSit(m)
    if (phase === 'letgo' && sitAt && now >= sitAt) {
      phase = 'sit'
      stage.dataset.phase = 'sit'
      setPose('sit', 20000)
      confetti(m.pawX, m.branchTop + m.branchH * 0.2, 16)
      audio.play('cheer')
      sitAt = now + 1500
    }
    if (phase === 'sit' && sitAt && now >= sitAt) showCard()
    if (pointAt && phase === 'play' && now >= pointAt) {
      pointAt = 0
      pointAtMatch()
    }

    swayNow = phase === 'sit' || phase === 'card' || phase === 'map' ? 0 : Math.sin(now / 620) * 1.3
    flipNow = actor.dataset.flip === '1' ? -1 : 1
    const aspect = ASPECT[currentPose()]
    const anchor = PAW[currentPose()]
    const actorH = m.monkeyH
    const actorW = Math.round(actorH * aspect)
    const seated = phase === 'sit' || phase === 'card' || phase === 'map'
    const top = seated ? branchY + m.branchH * 0.5 - actorH * 0.68 : m.restTop - rise
    actor.style.left = `${m.pawX - actorW * anchor.x}px`
    actor.style.top = `${top}px`
    actor.style.width = `${actorW}px`
    actor.style.height = `${actorH}px`
    actor.style.transformOrigin = `${anchor.x * 100}% ${anchor.y * 100}%`
    actor.style.transform = `rotate(${swayNow}deg) scaleX(${flipNow})`
    placePaw()

    if (phase === 'play' && now > poseUntil && pose.dataset.pose !== 'float') {
      pose.src = POSE.float
      pose.dataset.pose = 'float'
      poseWrap.classList.remove('react')
      actor.dataset.flip = '0'
      stage.dataset.moment = 'float'
      placePaw()
    }

    const speed = m.h / CROSS
    for (let i = balloons.length - 1; i >= 0; i--) {
      const item = balloons[i]
      if (!item) continue
      if (item.leaving || phase !== 'play') {
        item.leaving = true
        item.y -= m.h * 0.45 * dt
        const opacity = Math.max(0, Number(item.el.style.opacity || '1') - dt * 2.4)
        item.el.style.opacity = String(opacity)
        placeBalloon(item, m)
        if (opacity <= 0.02 || item.y < -m.balloon - 8) {
          item.el.remove()
          balloons.splice(i, 1)
        }
        continue
      }
      item.y -= speed * dt
      if (item.y < m.hud) item.y = m.h + 12
      placeBalloon(item, m)
    }
    ensureSky(m)
    for (const item of balloons) placeBalloon(item, m)

    if (reel && reelWide === m.wide) {
      const script = beats()
      const beat = script[beatI]
      if (beat && now - t0 >= beat.t) {
        if (beat.kind === 'lift') {
          setPose('float', 4000)
          if (steps < GOAL - 1) climb(1)
          beatI += 1
        } else if (beat.kind === 'wrong') {
          const missBalloon = balloons.find((item) => !item.match)
          if (missBalloon) {
            miss(missBalloon)
            beatI += 1
          }
        } else {
          const match = balloons.find((item) => item.match)
          if (match) {
            pop(match, beat.gag, beat.pose)
            beatI += 1
          }
        }
      }
    }
    stepBunch(m, dt)
    stepGags(m, dt)
    stepFreed(dt)

    requestAnimationFrame(frame)
  }

  back.addEventListener('click', () => {
    location.hash = ''
    location.reload()
  })
  stage.addEventListener('pointerdown', () => unlock())
  function intoCone(px: number, py: number, x: number, y: number, rad: number) {
    let dx = x - px
    let up = py - (y + rad)
    if (up < 20) up = 20
    const limit = Math.tan(CONE) * up
    if (dx > limit) dx = limit
    if (dx < -limit) dx = -limit
    const knotY = py - up
    return { x: px + dx, y: knotY - rad }
  }

  const masks = new Map<string, ImageData>()
  function poseMask() {
    if (!pose.complete || pose.naturalWidth === 0) return null
    const key = pose.currentSrc || pose.src
    const cached = masks.get(key)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = pose.naturalWidth
    canvas.height = pose.naturalHeight
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(pose, 0, 0)
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    masks.set(key, image)
    return image
  }

  function localFromClient(clientX: number, clientY: number) {
    const host = stage.getBoundingClientRect()
    const anchor = PAW[currentPose()]
    const sx = clientX - host.left
    const sy = clientY - host.top
    const ow = actor.offsetWidth
    const oh = actor.offsetHeight
    const originX = actor.offsetLeft + ow * anchor.x
    const originY = actor.offsetTop + oh * anchor.y
    const dx = sx - originX
    const dy = sy - originY
    const theta = (-swayNow * Math.PI) / 180
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    let lx = dx * cos - dy * sin
    const ly = dx * sin + dy * cos
    if (flipNow < 0) lx = -lx
    return { x: lx + ow * anchor.x, y: ly + oh * anchor.y }
  }

  function balloonHitsBody(rect: DOMRect) {
    const mask = poseMask()
    if (!mask) return false
    const samples = 10
    for (let sy = 0; sy <= samples; sy++) {
      for (let sx = 0; sx <= samples; sx++) {
        const nx = sx / samples
        const ny = sy / samples
        if ((nx - 0.5) ** 2 + (ny - 0.5) ** 2 > 0.25) continue
        const clientX = rect.left + rect.width * nx
        const clientY = rect.top + rect.height * ny
        const local = localFromClient(clientX, clientY)
        const px = Math.floor((local.x / actor.offsetWidth) * mask.width)
        const py = Math.floor((local.y / actor.offsetHeight) * mask.height)
        if (px < 0 || py < 0 || px >= mask.width || py >= mask.height) continue
        if (mask.data[(py * mask.width + px) * 4 + 3]! > 48) return true
      }
    }
    return false
  }

  function stepBunch(m: Metrics, dt: number) {
    const host = stage.getBoundingClientRect()
    const paw = pawEl.getBoundingClientRect()
    const px = paw.left + paw.width / 2 - host.left
    const py = paw.top + paw.height / 2 - host.top
    const targets = cluster(Math.max(1, held.length), m.balloon)
    for (let i = 0; i < held.length; i++) {
      const bit = held[i]
      const slot = targets[i]
      if (!bit || !slot) continue
      bit.age += dt
      const rad = slot.size / 2
      let tx = px + slot.x
      let ty = py + slot.y - bunchLead
      const aimed = intoCone(px, py, tx, ty, rad)
      tx = aimed.x
      ty = aimed.y
      const gapNow = Math.hypot(tx - bit.x, ty - bit.y)
      const omega = 5.2 + 6.4 * Math.min(1, 48 / Math.max(12, gapNow))
      bit.vx += (omega * omega * (tx - bit.x) - 2 * omega * bit.vx) * dt
      bit.vy += (omega * omega * (ty - bit.y) - 2 * omega * bit.vy) * dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      let knotGap = py - (bit.y + rad)
      let angle = Math.abs(Math.atan2(bit.x - px, Math.max(0.001, knotGap)))
      // If a pose change leaves a string across his face, ease it back into the cone without a snap.
      if (knotGap < 20 || angle > CONE * 0.9) {
        const pull = 1 - Math.exp(-dt * 16)
        bit.x += (tx - bit.x) * pull
        bit.y += (ty - bit.y) * pull
        bit.vx *= 0.5
        bit.vy *= 0.5
        knotGap = py - (bit.y + rad)
        angle = Math.abs(Math.atan2(bit.x - px, Math.max(0.001, knotGap)))
      }
      const remain = Math.hypot(tx - bit.x, ty - bit.y)
      const speed = Math.hypot(bit.vx, bit.vy)
      const aboveSprite = bit.y + rad < actor.offsetTop - 1
      const settled = remain < 10 && speed < 45 && knotGap >= 16 && angle <= CONE && aboveSprite
      if (settled) {
        bit.joined = true
        bit.body.dataset.hit = 'bunch'
      } else if (bit.joined && (knotGap < 14 || angle > CONE || !aboveSprite)) {
        bit.joined = false
        delete bit.body.dataset.hit
      }
    }
    for (let i = 0; i < held.length; i++) {
      const bit = held[i]
      const slot = targets[i]
      if (!bit || !slot) continue
      const rad = slot.size / 2
      bit.el.style.width = `${slot.size}px`
      bit.el.style.height = `${slot.size}px`
      bit.el.style.transform = `translate3d(${bit.x - rad}px, ${bit.y - rad}px, 0)`
      const knotX = bit.x
      const knotY = bit.y + rad
      const midX = px + (knotX - px) * 0.55
      const midY = py + (knotY - py) * 0.55
      bit.line.setAttribute('d', `M ${knotX} ${knotY} Q ${midX} ${midY} ${px} ${py}`)
      bit.end.style.left = `${px}px`
      bit.end.style.top = `${py}px`
    }
  }

  function detach(bit: Held) {
    const index = held.indexOf(bit)
    if (index >= 0) held.splice(index, 1)
    bit.line.remove()
    bit.end.remove()
    delete bit.body.dataset.hit
    bit.age = 0
    freed.push(bit)
  }

  function confetti(x: number, y: number, count: number) {
    const colors = ['#ff4b5c', '#ffd23a', '#3aa0ff', '#3dce5a', '#ff8a2a', '#fff6d8']
    for (let i = 0; i < count; i++) {
      const el = document.createElement('i')
      el.className = 'bit'
      el.style.background = colors[i % colors.length] ?? '#fff6d8'
      bits.append(el)
      const ang = -Math.PI / 2 + (i - (count - 1) / 2) * 0.38
      sparks.push({
        el,
        x,
        y,
        vx: Math.cos(ang) * (80 + (i % 3) * 18),
        vy: Math.sin(ang) * 110 - 30,
        t: 0,
      })
    }
  }

  function puff(bit: Held) {
    detach(bit)
    bit.vy = -46
    bit.vx += (bit.x % 2 === 0 ? -18 : 18)
    bit.el.dataset.pff = '1'
    confetti(bit.x, bit.y, 6)
    audio.play('pop', 0.5)
  }

  function releaseBunch() {
    const m = measure(stage)
    for (const bit of [...held]) {
      const dx = bit.x - m.pawX
      detach(bit)
      bit.vy = -130
      bit.vx = dx * 0.35
      bit.el.dataset.free = '1'
    }
  }

  function beginSit(_m: Metrics) {
    if (phase !== 'arrive') return
    phase = 'letgo'
    stage.dataset.phase = 'letgo'
    pointAt = 0
    setPose('float', 2000)
    releaseBunch()
    audio.play('win')
    sitAt = performance.now() + 560
  }

  function showMap() {
    phase = 'map'
    stage.dataset.phase = 'map'
    stage.querySelector('[data-proto-card]')?.remove()
    const map = document.createElement('div')
    map.className = 'proto-map'
    map.dataset.protoMap = '1'
    const scenes = ['jungle', 'jungle', 'beach', 'beach', 'night', 'night', 'snow', 'snow', 'candy', 'candy', 'jungle', 'beach']
    for (let n = 1; n <= 12; n++) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'level-node'
      button.dataset.level = String(n)
      button.dataset.scene = scenes[n - 1] ?? 'jungle'
      if (n === 1) {
        button.dataset.done = 'yes'
        button.dataset.unlocked = 'yes'
        button.textContent = '1'
      } else if (n === 2) {
        button.dataset.unlocked = 'yes'
        button.classList.add('just-unlocked')
        button.textContent = '2'
      } else {
        button.dataset.unlocked = 'no'
        button.disabled = true
        button.textContent = String(n)
      }
      map.append(button)
    }
    stage.append(map)
  }

  function showCard() {
    if (phase !== 'sit' || stage.querySelector('[data-proto-card]')) return
    phase = 'card'
    stage.dataset.phase = 'card'
    sitAt = 0
    const card = document.createElement('div')
    card.className = 'break-card'
    card.dataset.protoCard = '1'
    card.innerHTML = `
      <div class="cele-stars" aria-hidden="true"><i></i><i></i><i></i></div>
      <img class="cele-buddy" alt="" src="${sitUrl}" />
      <div class="cele-actions">
        <button type="button" class="round" data-proto-replay aria-label="Play again">↻</button>
        <button type="button" class="round next" data-proto-next aria-label="Next">→</button>
        <button type="button" class="round" data-proto-home aria-label="Back">⌂</button>
      </div>`
    card.querySelector('[data-proto-next]')?.addEventListener('click', () => {
      audio.play('ui')
      showMap()
    })
    card.querySelector('[data-proto-replay]')?.addEventListener('click', () => location.reload())
    card.querySelector('[data-proto-home]')?.addEventListener('click', () => {
      location.hash = ''
      location.reload()
    })
    stage.append(card)
  }

  interface Spark { el: HTMLElement; x: number; y: number; vx: number; vy: number; t: number }
  const sparks: Spark[] = []

  function gagMotion(kind: GagName, u: number, m: Metrics) {
    const ease = 1 - (1 - u) ** 2
    const off = m.h * 0.92
    if (kind === 'bird') {
      const flap = Math.sin(u * Math.PI * 8) * 12
      return { x: ease * m.short * 0.42, y: -ease * off, r: -10 + flap, sx: 1, sy: 1 }
    }
    if (kind === 'frog') {
      const hop = Math.sin(Math.min(u, 0.92) * Math.PI * 2) * m.short * 0.08
      return { x: ease * m.short * 0.3, y: -ease * off - Math.max(0, hop), r: hop * 0.4, sx: 1, sy: 1 }
    }
    if (kind === 'chute') {
      const open = 1 - (1 - Math.min(1, u / 0.32)) ** 2
      return {
        x: Math.sin(u * Math.PI * 2.2) * 28 * open,
        y: ease * off,
        r: Math.sin(u * Math.PI * 2) * 6,
        sx: 0.55 + 0.45 * open,
        sy: 0.32 + 0.68 * open,
      }
    }
    if (kind === 'butterfly') {
      const flutter = 0.82 + 0.18 * Math.sin(u * Math.PI * 14)
      return { x: Math.sin(u * Math.PI * 3) * 36 + ease * m.short * 0.2, y: -ease * off, r: Math.sin(u * Math.PI * 6) * 12, sx: flutter, sy: 1 }
    }
    if (kind === 'fish') {
      return { x: Math.sin(u * Math.PI) * m.short * 0.12, y: -ease * off, r: -u * 16, sx: 0.9, sy: 0.9 }
    }
    return { x: Math.sin(u * Math.PI * 2) * 20, y: -ease * off, r: u * 30, sx: 0.85 + 0.15 * Math.sin(u * Math.PI), sy: 0.85 }
  }

  function placeGag(gag: LiveGag, mot: { x: number; y: number; r: number; sx: number; sy: number }, scale: number) {
    gag.el.style.left = `${gag.x + mot.x + gag.nudgeX - gag.size / 2}px`
    gag.el.style.top = `${gag.y + mot.y + gag.nudgeY - gag.size / 2}px`
    const img = gag.el.querySelector('img')
    if (img) img.style.transform = `rotate(${mot.r}deg) scale(${scale * mot.sx}, ${scale * mot.sy})`
  }

  function pushClear(gag: LiveGag, mot: { x: number; y: number; r: number; sx: number; sy: number }, scale: number) {
    const blockers = Array.from(stage.querySelectorAll<HTMLElement>('[data-hit="balloon"], [data-hit="bunch"], [data-hit="monkey"]'))
    for (let pass = 0; pass < 8; pass++) {
      placeGag(gag, mot, scale)
      const rect = (gag.el.querySelector('img') ?? gag.el).getBoundingClientRect()
      let dx = 0
      let dy = 0
      for (const node of blockers) {
        const box = node.getBoundingClientRect()
        const overlapX = Math.min(rect.right, box.right) - Math.max(rect.left, box.left)
        const overlapY = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top)
        if (overlapX <= 1 || overlapY <= 1) continue
        const cx = (rect.left + rect.right) / 2
        const bx = (box.left + box.right) / 2
        dx += cx < bx ? -(overlapX + 12) : overlapX + 12
        dy -= overlapY + 18
      }
      if (dx === 0 && dy === 0) break
      gag.nudgeX += dx
      gag.nudgeY += dy
    }
    placeGag(gag, mot, scale)
  }

  function stepGags(m: Metrics, dt: number) {
    if (phase !== 'play') {
      for (const gag of liveGags) gag.leaving = true
      queuedGag = null
    }
    for (let i = liveGags.length - 1; i >= 0; i--) {
      const gag = liveGags[i]
      if (!gag) continue
      if (gag.leaving) {
        gag.leave += dt
        gag.nudgeY -= m.h * dt * 1.4
        gag.el.style.opacity = String(Math.max(0, 1 - gag.leave / 0.15))
        placeGag(gag, { x: 0, y: 0, r: 0, sx: 1, sy: 1 }, 1)
        if (gag.leave >= 0.15) {
          gag.el.remove()
          liveGags.splice(i, 1)
        }
        continue
      }
      gag.t += dt
      const u = Math.min(1, gag.t / gag.dur)
      const appear = 1 - (1 - Math.min(1, gag.t / 0.28)) ** 2
      const scale = 0.3 + 0.7 * appear
      const fade = u < 0.78 ? 1 : Math.max(0, 1 - (u - 0.78) / 0.22)
      const mot = gagMotion(gag.kind, u, m)
      const img = gag.el.querySelector('img')
      if (img) img.style.opacity = String(fade)
      pushClear(gag, mot, scale)
      if (gag.t >= gag.dur) {
        gag.el.remove()
        liveGags.splice(i, 1)
      }
    }
    if (liveGags.length === 0 && queuedGag && phase === 'play') {
      const next = queuedGag
      queuedGag = null
      spawnGag(next.name, next.x, next.y)
    }
  }

  function stepFreed(dt: number) {
    for (let i = freed.length - 1; i >= 0; i--) {
      const bit = freed[i]
      if (!bit) continue
      bit.age += dt
      const puffing = bit.el.dataset.pff === '1'
      const dur = puffing ? 0.62 : 1.55
      bit.vy += (puffing ? 36 : -16) * dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      const u = Math.min(1, bit.age / dur)
      const rad = (bit.el.offsetWidth || 36) / 2
      const s = puffing ? 1 - u * 0.65 : 1
      bit.el.style.opacity = String(1 - u)
      bit.el.style.transform = `translate3d(${bit.x - rad}px, ${bit.y - rad}px, 0) scale(${s})`
      if (u >= 1) {
        bit.el.remove()
        freed.splice(i, 1)
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const spark = sparks[i]
      if (!spark) continue
      spark.t += dt
      spark.vy += 280 * dt
      spark.x += spark.vx * dt
      spark.y += spark.vy * dt
      const u = Math.min(1, spark.t / 0.8)
      spark.el.style.opacity = String(1 - u)
      spark.el.style.transform = `translate3d(${spark.x}px, ${spark.y}px, 0) rotate(${spark.t * 240}deg)`
      if (u >= 1) {
        spark.el.remove()
        sparks.splice(i, 1)
      }
    }
  }

  ;(window as unknown as {
    __bunchAudit: () => { badAngle: number; minGap: number; overlaps: number }
    __riseAudit: () => { rise: number; target: number; vel: number; steps: number; step: number; held: number; phase: string }
  }).__bunchAudit = () => {
    const paw = pawEl.getBoundingClientRect()
    const px = paw.left + paw.width / 2
    const py = paw.top + paw.height / 2
    let badAngle = 0
    let minGap = 999
    let overlaps = 0
    for (const bit of held) {
      if (!bit.joined) continue
      const rect = bit.el.getBoundingClientRect()
      const kx = rect.left + rect.width / 2
      const ky = rect.bottom
      const dx = kx - px
      const up = py - ky
      const angle = Math.abs(Math.atan2(dx, Math.max(0.001, up)) * (180 / Math.PI))
      if (angle > badAngle) badAngle = angle
      if (up < minGap) minGap = up
      if (balloonHitsBody(rect)) overlaps += 1
    }
    if (!Number.isFinite(minGap)) minGap = 999
    return { badAngle, minGap, overlaps }
  }

  ;(window as unknown as {
    __riseAudit: () => { rise: number; target: number; vel: number; steps: number; step: number; held: number; phase: string }
  }).__riseAudit = () => ({
    rise,
    target: targetRise,
    vel: riseVel,
    steps,
    step: stepNow,
    held: held.filter((bit) => bit.joined).length,
    phase,
  })

  paintLayers(measure(stage).wide)
  ensureSky(measure(stage))
  placePaw()
  requestAnimationFrame(frame)
}
