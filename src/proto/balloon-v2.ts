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

/** Level 1 of the v2 pacing table: 8 pops, 14s to cross one screen, 2 in the sky. */
const GOAL = 8
const CROSS = 14
const HOP = 96
const POP_RISE = 18
const LIFT_MS = 2700
const SURPRISE_MS = 2300
const REACT_MS = 1500

const POSE = {
  float: floatUrl,
  cheer: cheerUrl,
  giggle: giggleUrl,
  bonk: bonkUrl,
  slip: slipUrl,
  dance: danceUrl,
  shrug: shrugUrl,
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
}

const ASPECT: Record<PoseName, number> = {
  float: 615 / 947,
  cheer: 710 / 881,
  giggle: 709 / 797,
  bonk: 706 / 947,
  slip: 782 / 913,
  dance: 731 / 900,
  shrug: 670 / 883,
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
}

function bunchSize(index: number, sky: number) {
  return sky * Math.min(0.7, 0.48 + index * 0.045)
}

/** Balloons packed into the upward cone, closest to the paw first, so the bouquet stays short. */
function cluster(count: number, sky: number) {
  const placed: Array<{ x: number; y: number; size: number }> = []
  for (let i = 0; i < count; i++) {
    const size = bunchSize(i, sky)
    const rad = size / 2
    const prefer = PREFER_DEG[i] ?? 0
    let best: { x: number; y: number; size: number; score: number } | null = null
    for (let deg = prefer - 12; deg <= prefer + 12; deg += 2) {
      if (Math.abs(deg) > 24) continue
      const ang = (deg * Math.PI) / 180
      for (let dist = 16; dist < 340; dist += 2) {
        const kx = Math.sin(ang) * dist
        const ky = -Math.cos(ang) * dist
        if (Math.atan2(Math.abs(kx), dist) > CONE + 0.001) continue
        const cx = kx
        const cy = ky - rad
        let clear = true
        for (const other of placed) {
          if (Math.hypot(cx - other.x, cy - other.y) < rad + other.size / 2 + 4) {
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
    if (best) placed.push({ x: best.x, y: best.y, size: best.size })
  }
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
  const hud = wide ? 68 : 88
  // Landscape stays a little smaller so the bunch still fits above his paw.
  const monkeyH = Math.round(short * (wide ? 0.3 : 0.4))
  const footGap = wide ? 4 : 10
  const restTop = h - footGap - monkeyH
  const host = stage.getBoundingClientRect()
  const buttons = Array.from(stage.querySelectorAll<HTMLElement>('[data-hit="hud"]'), (el) => el.getBoundingClientRect())
  const laidOut = buttons.some((box) => box.width > 8)
  const leftEdge = laidOut ? Math.min(...buttons.map((box) => box.right)) - host.left : wide ? 80 : 88
  const rightEdge = laidOut ? Math.max(...buttons.map((box) => box.left)) - host.left : w - (wide ? 80 : 88)
  const reach = Math.max(
    ...((Object.keys(PAW) as PoseName[]).map((name) => monkeyH * ASPECT[name] * (1 - PAW[name].x))),
  )
  let balloon = Math.max(48, Math.min(60, short * 0.17))
  let pawX = leftEdge + 80
  let lanes = [0, 1]
  let bounds = bunchBounds(BUNCH_CAP, balloon)
  for (let pass = 0; pass < 2; pass++) {
    bounds = bunchBounds(BUNCH_CAP, balloon)
    const minPaw = leftEdge + 12 + bounds.left
    const maxPaw = rightEdge - 12 - bounds.right
    pawX = minPaw <= maxPaw ? minPaw : (leftEdge + rightEdge) / 2
    const laneStart = wide ? Math.max(pawX + reach + 18, w * 0.4) : pawX + reach + 14
    const laneSpacing = Math.max(90, w - laneStart - 12) / 2
    balloon = Math.max(48, Math.min(60, short * 0.17, (laneSpacing - 14) / 1.18))
    lanes = [0, 1].map((i) => laneStart + laneSpacing * (i + 0.5) - balloon / 2)
  }
  // The paw rests this far down. Rise plus the lift lead have to leave the bouquet on screen.
  const pawRest = restTop + 0.04 * monkeyH
  const spare = Math.max(88, pawRest - bounds.above - 8)
  const lead = Math.min(64, Math.max(28, spare * (wide ? 0.42 : 0.14)))
  const maxRise = Math.max(48, spare - lead)
  return { w, h, wide, short, hud, monkeyH, pawX, restTop, maxRise, lead, stack: bounds.above, balloon, lanes }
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
  pose.src = POSE.float
  pose.dataset.hit = 'monkey'
  pose.dataset.pose = 'float'
  const pawEl = document.createElement('i')
  pawEl.className = 'paw'
  pawEl.dataset.paw = 'float'
  poseWrap.append(pose, pawEl)
  actor.append(poseWrap)

  const leashes = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  leashes.setAttribute('class', 'leashes')
  const balloonsHost = document.createElement('div')
  const gags = document.createElement('div')
  const stringEnds = document.createElement('div')
  stage.append(world, balloonsHost, actor, leashes, stringEnds, gags, hud)
  root.append(stage)

  let pops = 0
  let heldRise = 0
  let bunchLead = 0
  let hop = 0
  let swayNow = 0
  let flipNow = 1
  let camera = 0
  let lift: { from: number; to: number; t0: number } | null = null
  let poseUntil = 0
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

  function showGag(name: GagName, anchor: DOMRect) {
    const m = measure(stage)
    const size = Math.round(m.short * 0.4)
    const host = stage.getBoundingClientRect()
    const ax = anchor.left - host.left + anchor.width / 2
    const ay = anchor.top - host.top + anchor.height / 2
    // Keep the reveal in the open sky, nudged toward the balloon, so it stays large and clear of the monkey.
    const cx = Math.max(size / 2 + 8, Math.min(m.w - size / 2 - 8, ax))
    const cy = Math.max(m.hud + size / 2 + 8, Math.min(m.h * 0.4, ay))
    const left = cx - size / 2
    const top = cy - size / 2
    gags.replaceChildren()
    const gag = document.createElement('div')
    gag.className = `gag ${name}`
    gag.style.width = `${size}px`
    gag.style.height = `${size}px`
    gag.style.left = `${left}px`
    gag.style.top = `${top}px`
    gag.style.setProperty('--dx', `${ax - (left + size / 2)}px`)
    gag.style.setProperty('--dy', `${ay - (top + size / 2)}px`)
    const exitX = name === 'fish' ? '0px' : name === 'frog' ? '30px' : '46px'
    const exitY = name === 'fish' ? '36px' : name === 'chute' ? '28px' : '-24px'
    gag.style.setProperty('--ex', exitX)
    gag.style.setProperty('--ey', exitY)
    const img = document.createElement('img')
    img.alt = ''
    img.src = GAG[name]
    gag.append(img)
    gags.append(gag)
    window.setTimeout(() => gag.remove(), SURPRISE_MS + 40)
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

  function pop(item: SkyBalloon, gag?: GagName, face?: PoseName) {
    if (lift) return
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
    hop += HOP
    heldRise += POP_RISE
    const m = measure(stage)
    heldRise = Math.min(heldRise, Math.max(0, m.maxRise - 180))
    if (held.length < BUNCH_CAP) held.push(makeHeld(MATCH, fromX, fromY))
    setPose(reaction, REACT_MS)
    showGag(name, rect)
    playGag(name)
    stage.dataset.pops = String(pops)
    if (!reel && pops >= GOAL) beginLift()
  }

  function miss(item: SkyBalloon) {
    if (lift) return
    audio.play('boop')
    item.el.classList.remove('wobble')
    void item.el.offsetWidth
    item.el.classList.add('wobble')
    setPose('shrug', REACT_MS)
    const match = balloons.find((balloon) => balloon.match)
    if (match) {
      const balloonBox = match.body.getBoundingClientRect()
      const actorBox = actor.getBoundingClientRect()
      const balloonX = balloonBox.left + balloonBox.width / 2
      const actorX = actorBox.left + actorBox.width / 2
      actor.dataset.flip = balloonX < actorX ? '1' : '0'
      match.el.classList.remove('hint')
      void match.el.offsetWidth
      match.el.classList.add('hint')
    }
  }

  function beginLift() {
    if (lift) return
    const m = measure(stage)
    const from = heldRise
    const to = Math.max(from + 120, m.maxRise * 0.92)
    lift = { from, to: Math.min(to, m.maxRise), t0: performance.now() }
    setPose('float', 1500)
    audio.play('win')
    launchBirds(m)
    stage.dataset.lift = 'on'
  }

  function launchBirds(m: Metrics) {
    const host = stage.getBoundingClientRect()
    const buttons = Array.from(hud.querySelectorAll<HTMLElement>('[data-hit="hud"]'), (el) => el.getBoundingClientRect())
    const leftBtn = buttons.reduce((a, b) => (a.left < b.left ? a : b))
    const rightBtn = buttons.reduce((a, b) => (a.left > b.left ? a : b))
    const size = Math.min(Math.round(m.short * 0.14), Math.round(leftBtn.height - 14))
    const height = Math.round(size * 0.72)
    const x0 = leftBtn.right - host.left + 18
    const x1 = rightBtn.left - host.left - size - 28
    const travel = Math.max(40, x1 - x0)
    for (let i = 0; i < 2; i++) {
      const bird = document.createElement('img')
      bird.alt = ''
      bird.src = birdUrl
      bird.className = 'pass-bird'
      bird.style.width = `${size}px`
      bird.style.height = `${height}px`
      bird.style.left = `${x0}px`
      bird.style.top = `${leftBtn.top - host.top + (leftBtn.height - height) / 2}px`
      bird.style.setProperty('--pass', `${travel}px`)
      bird.style.animationDelay = `${i * 0.55}s`
      stage.append(bird)
      window.setTimeout(() => bird.remove(), 3200)
    }
  }

  function placeBalloon(item: SkyBalloon, m: Metrics) {
    item.el.style.width = `${m.balloon}px`
    item.body.style.height = `${m.balloon}px`
    item.el.style.transform = `translate3d(${m.lanes[item.lane]}px, ${item.y}px, 0)`
  }

  function ensureSky(m: Metrics) {
    for (const lane of [0, 1]) {
      if (balloons.some((item) => item.lane === lane)) continue
      const other = balloons[0]
      const y = other ? Math.min(m.h - 8, other.y + m.h * 0.42) : m.h * (lane === 0 ? 0.38 : 0.74)
      const start = other && Math.abs(y - other.y) < m.balloon * 1.4 ? m.h + 8 : y
      spawn(lane, start)
    }
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const m = measure(stage)
    if (!wideLocked) {
      wideLocked = true
      reelWide = m.wide
      paintLayers(m.wide)
    }
    if (lift) {
      const u = Math.min(1, (now - lift.t0) / LIFT_MS)
      const eased = 1 - (1 - u) ** 2.2
      heldRise = lift.from + (lift.to - lift.from) * eased
      if (u >= 1) {
        heldRise = lift.to
        lift = null
        stage.dataset.lift = 'done'
      }
    }
    hop *= Math.exp(-dt * 1.7)
    if (hop < 0.4) hop = 0
    const leadTarget = lift ? m.lead : 0
    bunchLead += (leadTarget - bunchLead) * (1 - Math.exp(-dt * (lift ? 3.4 : 1.8)))
    const follow = lift ? 0.55 : 1.15
    camera += (heldRise - camera) * (1 - Math.exp(-dt * follow))
    const fade = Math.min(1, Math.max(0, (heldRise - 30) / (m.maxRise * 0.72)))
    skyBeach.style.opacity = String(fade)
    skyJungle.style.opacity = String(1 - fade * 0.35)
    skyJungle.style.transform = `translate3d(0, ${camera * 0.1}px, 0)`
    skyBeach.style.transform = `translate3d(0, ${camera * 0.05}px, 0)`
    ground.style.transform = `translate3d(0, ${camera * 0.72}px, 0)`
    ground.style.opacity = String(1 - fade * 0.85)

    swayNow = Math.sin(now / (lift ? 280 : 560)) * (lift ? 7 : 1.8)
    flipNow = actor.dataset.flip === '1' ? -1 : 1
    const bob = Math.sin(now / 360) * (lift ? 5 : 2.5)
    const aspect = ASPECT[currentPose()]
    const anchor = PAW[currentPose()]
    const actorH = m.monkeyH
    const actorW = Math.round(actorH * aspect)
    const pawDrop = anchor.y * actorH
    // Keep the top of the bouquet on screen even during the hop.
    const minTop = m.stack + bunchLead + 8 - pawDrop
    const top = Math.max(minTop, m.restTop - heldRise - hop + bob)
    // The raised paw stays at pawX for every pose, so the bouquet never slides onto his face.
    actor.style.left = `${m.pawX - actorW * anchor.x}px`
    actor.style.top = `${top}px`
    actor.style.width = `${actorW}px`
    actor.style.height = `${actorH}px`
    actor.style.transformOrigin = `${anchor.x * 100}% ${anchor.y * 100}%`
    actor.style.transform = `rotate(${swayNow}deg) scaleX(${flipNow})`
    placePaw()

    if (now > poseUntil && pose.dataset.pose !== 'float') {
      pose.src = POSE.float
      pose.dataset.pose = 'float'
      poseWrap.classList.remove('react')
      actor.dataset.flip = '0'
      stage.dataset.moment = 'float'
      placePaw()
    }

    const speed = m.h / CROSS
    for (const item of balloons) {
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
          beginLift()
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
    if (up < 15) up = 15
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
    if (held.length === 0) {
      const first = cluster(1, m.balloon)[0]
      const seed = makeHeld(MATCH, px + (first?.x ?? 0), py + (first?.y ?? -40))
      seed.joined = true
      seed.age = 1
      seed.body.dataset.hit = 'bunch'
      held.push(seed)
    }
    const targets = cluster(held.length, m.balloon)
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
      const flying = bit.age < 0.5
      const pull = flying ? 9 : 26
      const damp = flying ? 5 : 9
      bit.vx += ((tx - bit.x) * pull - bit.vx * damp) * dt
      bit.vy += ((ty - bit.y) * pull - bit.vy * damp) * dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      if (!flying) {
        const heldUp = intoCone(px, py, bit.x, bit.y, rad)
        bit.x = heldUp.x
        bit.y = heldUp.y
        bit.joined = true
        bit.body.dataset.hit = 'bunch'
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

  ;(window as unknown as { __bunchAudit: () => { badAngle: number; minGap: number; overlaps: number } }).__bunchAudit = () => {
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

  paintLayers(measure(stage).wide)
  ensureSky(measure(stage))
  placePaw()
  requestAnimationFrame(frame)
}
