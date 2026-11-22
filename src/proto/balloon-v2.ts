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
  bunch: 'above' | 'beside'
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

function measure(stage: HTMLElement, _rises: number, _tuck: boolean): Metrics {
  const w = stage.clientWidth
  const h = stage.clientHeight
  const wide = w / h > 1
  const short = Math.min(w, h)
  const hud = wide ? 68 : 88
  const monkeyH = Math.round(short * (wide ? 0.36 : 0.42))
  const monkeyW = Math.round(monkeyH * 0.84)
  const actorLeft = wide ? 18 : 12
  const footGap = wide ? 8 : 16
  const restTop = h - footGap - monkeyH
  const fullBunch = 4 * 30 + 34 + 28
  const maxRise = wide ? Math.max(80, restTop - hud - 20) : Math.max(160, restTop - hud - fullBunch)
  const swing = monkeyH * Math.sin((8 * Math.PI) / 180) + 18
  const leftLimit = wide
    ? Math.max(actorLeft + monkeyW + 48 + 40 + swing, w * 0.46)
    : actorLeft + monkeyW + swing
  const avail = Math.max(80, w - leftLimit - 12)
  const spacing = avail / 2
  const balloon = Math.max(52, Math.min(short * 0.2, (spacing - 14) / 1.18))
  const lanes = [0, 1].map((i) => leftLimit + spacing * (i + 0.5) - balloon / 2)
  return {
    w, h, wide, short, hud, monkeyH, monkeyW, actorLeft, restTop, maxRise, balloon, lanes,
    bunch: wide ? 'beside' : 'above',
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
  const bunch = document.createElement('div')
  bunch.className = 'bunch above'
  const pose = document.createElement('img')
  pose.className = 'pose'
  pose.alt = ''
  pose.src = POSE.float
  pose.dataset.hit = 'monkey'
  actor.append(bunch, pose)

  const balloonsHost = document.createElement('div')
  const gags = document.createElement('div')
  stage.append(world, balloonsHost, actor, gags, hud)
  root.append(stage)

  let strings = 1
  let pops = 0
  let heldRise = 0
  let hop = 0
  let camera = 0
  let lift: { from: number; to: number; t0: number } | null = null
  let poseUntil = 0
  let lookUntil = 0
  let said = false
  let beatI = 0
  let colorN = 0
  let idN = 1
  let last = performance.now()
  const t0 = last
  const balloons: SkyBalloon[] = []
  const beats = () => (measure(stage, strings, false).wide ? landBeats() : portraitBeats())
  let wideLocked = false
  let reelWide = false
  let bunchKey = ''

  function paintLayers(wide: boolean) {
    skyJungle.src = wide ? SCENE_SRC.monkeyLand : SCENE_SRC.monkey
    skyBeach.src = wide ? SCENE_SRC.beachLand : SCENE_SRC.beach
    groundImg.src = skyJungle.src
  }

  function drawBunch(m: Metrics, actorTop: number) {
    const n = Math.min(5, strings)
    const sizes = Array.from({ length: n }, (_, i) => (i === n - 1 ? 34 : 24))
    const above = !m.wide
    const key = `${above ? 'up' : 'side'}:${n}:${pose.dataset.pose ?? ''}:${Math.round(actorTop / 40)}`
    if (key === bunchKey) return
    bunchKey = key
    bunch.className = above ? 'bunch above' : 'bunch beside'
    bunch.replaceChildren()
    let cursor = 0
    sizes.forEach((size, i) => {
      const bit = document.createElement('span')
      bit.className = 'bb'
      const round = document.createElement('span')
      round.className = 'round-bit'
      round.dataset.hit = 'bunch'
      round.style.color = i === n - 1 ? MATCH : OTHERS[i % OTHERS.length]
      round.style.width = `${size}px`
      round.style.height = `${size}px`
      round.innerHTML = balloonSvg(`bunch${i}${n}`)
      const twine = document.createElement('i')
      twine.className = 'twine'
      twine.style.height = above ? '16px' : '10px'
      bit.append(round, twine)
      if (above) {
        bit.style.left = '2px'
        bit.style.bottom = `${cursor}px`
      } else {
        bit.style.left = '0px'
        bit.style.top = `${cursor}px`
      }
      cursor += size + 6
      bunch.append(bit)
    })
    bunch.style.visibility = pose.dataset.pose === 'bonk' ? 'hidden' : ''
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
    const m = measure(stage, strings, lift !== null)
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
    pose.classList.remove('react')
    void pose.offsetWidth
    if (name !== 'float') pose.classList.add('react')
    poseUntil = performance.now() + hold
    lookUntil = performance.now() + Math.min(SURPRISE_MS, hold + 200)
    actor.classList.toggle('bonk', name === 'bonk')
    stage.dataset.moment = name
    bunchKey = ''
  }

  function pop(item: SkyBalloon, gag?: GagName, face?: PoseName) {
    if (lift) return
    const order: GagName[] = ['bird', 'frog', 'chute', 'stars', 'butterfly', 'fish']
    const faces: PoseName[] = ['cheer', 'giggle', 'slip', 'dance', 'cheer', 'bonk']
    const name = gag ?? order[pops % order.length]
    const reaction = face ?? faces[pops % faces.length]
    const rect = item.body.getBoundingClientRect()
    item.el.remove()
    const index = balloons.indexOf(item)
    if (index >= 0) balloons.splice(index, 1)
    pops += 1
    strings += 1
    hop += HOP
    heldRise += POP_RISE
    const m = measure(stage, strings, false)
    heldRise = Math.min(heldRise, Math.max(0, m.maxRise - 180))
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
    lookUntil = performance.now() + 1300
  }

  function beginLift() {
    if (lift) return
    const m = measure(stage, strings, true)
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
    const m = measure(stage, strings, lift !== null)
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

    const sway = Math.sin(now / 480) * (lift ? 3.4 : 2.2)
    const look = now < lookUntil ? 3.2 : 0
    const bob = Math.sin(now / 360) * (lift ? 7 : 3.5)
    const top = m.restTop - heldRise - hop + bob
    actor.style.left = `${m.actorLeft}px`
    actor.style.top = `${top}px`
    actor.style.width = `${m.monkeyW}px`
    actor.style.height = `${m.monkeyH}px`
    actor.style.transform = `rotate(${sway + look}deg)`

    if (now > poseUntil && pose.dataset.pose !== 'float') {
      pose.src = POSE.float
      pose.dataset.pose = 'float'
      pose.classList.remove('react')
      actor.classList.remove('bonk')
      stage.dataset.moment = 'float'
      bunchKey = ''
    }

    const speed = m.h / CROSS
    for (const item of balloons) {
      item.y -= speed * dt
      if (item.y < m.hud) item.y = m.h + 12
      placeBalloon(item, m)
    }
    ensureSky(m)
    for (const item of balloons) placeBalloon(item, m)
    drawBunch(m, top)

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
  paintLayers(measure(stage, 1, false).wide)
  ensureSky(measure(stage, 1, false))
  requestAnimationFrame(frame)
}
