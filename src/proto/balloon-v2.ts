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

/** Where the strings meet, as a fraction of that pose's picture. */
const PAW: Record<PoseName, { x: number; y: number }> = {
  float: { x: 0.83, y: 0.17 },
  cheer: { x: 0.9, y: 0.21 },
  giggle: { x: 0.83, y: 0.14 },
  bonk: { x: 0.84, y: 0.43 },
  slip: { x: 0.86, y: 0.36 },
  dance: { x: 0.9, y: 0.31 },
  shrug: { x: 0.18, y: 0.55 },
}

const ASPECT: Record<PoseName, number> = {
  float: 754 / 894,
  cheer: 768 / 918,
  giggle: 714 / 900,
  bonk: 599 / 945,
  slip: 766 / 902,
  dance: 712 / 920,
  shrug: 731 / 888,
}

/** Fan slots in units of a sky balloon. Later slots sit higher and read as the bunch growing. */
const CLOUD: Array<[number, number]> = [
  [0, -0.95],
  [-0.72, -0.72],
  [0.72, -0.72],
  [-0.38, -1.48],
  [0.4, -1.5],
  [0, -1.95],
]

interface Metrics {
  w: number
  h: number
  wide: boolean
  short: number
  hud: number
  monkeyH: number
  monkeyW: number
  actorLeft: number
  restTop: number
  maxRise: number
  balloon: number
  lanes: number[]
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
  const monkeyW = Math.round(monkeyH * 0.86)
  const actorLeft = wide ? 10 : 14
  const footGap = wide ? 4 : 10
  const restTop = h - footGap - monkeyH
  const reserve = Math.round(short * 0.22)
  const maxRise = Math.max(72, restTop - hud - reserve)
  const leftLimit = wide
    ? Math.max(actorLeft + monkeyW + short * 0.16, w * 0.38)
    : actorLeft + monkeyW + short * 0.08 + 12
  const avail = Math.max(80, w - leftLimit - 12)
  const spacing = avail / 2
  const balloon = Math.max(52, Math.min(short * 0.2, (spacing - 14) / 1.18))
  const lanes = [0, 1].map((i) => leftLimit + spacing * (i + 0.5) - balloon / 2)
  return { w, h, wide, short, hud, monkeyH, monkeyW, actorLeft, restTop, maxRise, balloon, lanes }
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
  let hop = 0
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

  function bunchSize(index: number, sky: number) {
    return sky * Math.min(0.7, 0.48 + index * 0.045)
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
    return { el, body, end, line, x, y, vx: 0, vy: 0, color, joined: false }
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
    if (held.length < CLOUD.length) held.push(makeHeld(MATCH, fromX, fromY))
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
    setPose('dance', 1500)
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
    const follow = lift ? 0.55 : 1.15
    camera += (heldRise - camera) * (1 - Math.exp(-dt * follow))
    const fade = Math.min(1, Math.max(0, (heldRise - 30) / (m.maxRise * 0.72)))
    skyBeach.style.opacity = String(fade)
    skyJungle.style.opacity = String(1 - fade * 0.35)
    skyJungle.style.transform = `translate3d(0, ${camera * 0.1}px, 0)`
    skyBeach.style.transform = `translate3d(0, ${camera * 0.05}px, 0)`
    ground.style.transform = `translate3d(0, ${camera * 0.72}px, 0)`
    ground.style.opacity = String(1 - fade * 0.85)

    const sway = Math.sin(now / 520) * (lift ? 3.2 : 2.1)
    const bob = Math.sin(now / 360) * (lift ? 7 : 3.5)
    const aspect = ASPECT[currentPose()]
    const actorH = m.monkeyH
    const actorW = Math.round(actorH * aspect)
    const top = m.restTop - heldRise - hop + bob
    const flip = actor.dataset.flip === '1' ? -1 : 1
    actor.style.left = `${m.actorLeft}px`
    actor.style.top = `${top}px`
    actor.style.width = `${actorW}px`
    actor.style.height = `${actorH}px`
    actor.style.transform = `rotate(${sway}deg) scaleX(${flip})`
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
    stepBunch(m, dt)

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

    requestAnimationFrame(frame)
  }

  back.addEventListener('click', () => {
    location.hash = ''
    location.reload()
  })
  stage.addEventListener('pointerdown', () => unlock())
  function stepBunch(m: Metrics, dt: number) {
    if (held.length === 0) {
      const host0 = stage.getBoundingClientRect()
      const paw0 = pawEl.getBoundingClientRect()
      const seed = makeHeld(MATCH, paw0.left - host0.left + paw0.width / 2, paw0.top - host0.top - m.balloon * 0.85)
      seed.joined = true
      seed.body.dataset.hit = 'bunch'
      held.push(seed)
    }
    const host = stage.getBoundingClientRect()
    const paw = pawEl.getBoundingClientRect()
    const px = paw.left + paw.width / 2 - host.left
    const py = paw.top + paw.height / 2 - host.top
    const actorBox = actor.getBoundingClientRect()
    const scale = m.balloon * 0.86
    const shown = held.slice(0, CLOUD.length)
    for (let i = 0; i < shown.length; i++) {
      const bit = shown[i]
      if (!bit) continue
      const size = bunchSize(i, m.balloon)
      const slot = CLOUD[i] ?? CLOUD[0]
      const tx = px + (slot?.[0] ?? 0) * scale
      let ty = py + (slot?.[1] ?? -1) * scale
      const rad = size / 2
      const actorTop = actorBox.top - host.top
      const actorLeft = actorBox.left - host.left
      const actorRight = actorBox.right - host.left
      if (ty + rad > actorTop - 4 && tx + rad > actorLeft && tx - rad < actorRight) {
        ty = actorTop - rad - 6
      }
      if (ty - rad < m.hud + 4) ty = m.hud + rad + 6
      const laneLeft = m.lanes[0] ?? m.w
      const clampedX = Math.min(tx, laneLeft - 8 - rad)
      const ax = (clampedX - bit.x) * 22 - bit.vx * 8
      const ay = (ty - bit.y) * 22 - bit.vy * 8
      bit.vx += ax * dt
      bit.vy += ay * dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      const settled = Math.hypot(clampedX - bit.x, ty - bit.y) < 22
      if (settled && !bit.joined) {
        bit.joined = true
        bit.body.dataset.hit = 'bunch'
      }
    }
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        const a = shown[i]
        const b = shown[j]
        if (!a || !b) continue
        const ra = bunchSize(i, m.balloon) / 2
        const rb = bunchSize(j, m.balloon) / 2
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.hypot(dx, dy) || 0.01
        const need = ra + rb + 8
        if (dist < need) {
          const push = (need - dist) / 2
          const ux = dx / dist
          const uy = dy / dist
          a.x -= ux * push
          a.y -= uy * push
          b.x += ux * push
          b.y += uy * push
        }
      }
    }
    for (let i = 0; i < shown.length; i++) {
      const bit = shown[i]
      if (!bit) continue
      const size = bunchSize(i, m.balloon)
      const rad = size / 2
      bit.el.style.width = `${size}px`
      bit.el.style.height = `${size}px`
      bit.el.style.transform = `translate3d(${bit.x - rad}px, ${bit.y - rad}px, 0)`
      const knotX = bit.x
      const knotY = bit.y + rad
      const bend = 8 + Math.sin(performance.now() / 380 + i) * 5
      bit.line.setAttribute('d', `M ${knotX} ${knotY} Q ${(knotX + px) / 2 + bend} ${(knotY + py) / 2} ${px} ${py}`)
      bit.end.style.left = `${px}px`
      bit.end.style.top = `${py}px`
    }
  }

  paintLayers(measure(stage).wide)
  ensureSky(measure(stage))
  placePaw()
  requestAnimationFrame(frame)
}
