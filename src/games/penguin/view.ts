/**
 * Penguin ski, level 1 (games/penguin-ski/GENERATOR_SPEC.md, DESIGN.md). A side-view downhill ski, left
 * to right, drawn on a game-local canvas inside the play stage. The camera lives here, not in the shared
 * stage or camera code. The whole playfield is the tap target; there is no HUD and no words (the dev
 * labels are test-only, see dev.ts).
 *
 * TEMPORARY ART (concept art, not production):
 *   - the penguin is the design-sheet still `games/penguin-ski/sheet/penguin-ski-side.png` (WebP copy in
 *     art/v1/games/penguin/ski-side.webp), squashed and rotated in code; there is no Rive ski rig yet;
 *   - the bump and the splash are the sheet cutouts `sheet/parts/bump.png` and `sheet/parts/splash.png`;
 *   - the slope, ice body, ramp, wall, cliffs and water are drawn in code in the sheet's white-cap, pale-blue
 *     ice language until a slope kit exists;
 *   - the sky and far hills are the existing penguin scene layers (art/v1/scenes/penguin), hazed.
 * The finish is a temporary ice gate with a flag (F1). Crossing it runs the play shell's usual celebration
 * (api.onWin) with the existing front-facing penguin.riv.
 */
import { warmImages } from '../../ui/preload.ts'
import type { GameApi, RunningGame } from '../types.ts'
import { buildCourse, level1, orderStrip, type Course } from './course.ts'
import { LABELS_KEY, devStart, labelsChoice } from './dev.ts'
import { KNOBS as K } from './knobs.ts'
import { currentPiece, startState, step, tap, type SkiEvent, type SkiState } from './logic.ts'
import skyPortrait from '../../../art/v1/scenes/penguin/sky-portrait.webp?url'
import skyLandscape from '../../../art/v1/scenes/penguin/sky-landscape.webp?url'
import farHills from '../../../art/v1/scenes/penguin/far.webp?url'
import penguinSrc from '../../../art/v1/games/penguin/ski-side.webp?url'
import bumpSrc from '../../../art/v1/games/penguin/bump.webp?url'
import splashSrc from '../../../art/v1/games/penguin/splash.webp?url'
import './ski.css'

/** The far strip is drawn at @3x (2560 x 609 art px). */
const FAR = { w: 2560, h: 609, px: 1 / 3 } as const
/** Sprite proportions and where his skis touch the snow (fractions of the trimmed sprite). */
const PENGUIN = { aspect: 216 / 240, footX: 0.5 } as const
const BUMP = { aspect: 311 / 140 } as const
/** The splash cutout: the water line sits this far down the picture. */
const SPLASH = { aspect: 366 / 300, waterAt: 0.63 } as const
const SIM_DT = 1 / 120

const landscape = () => window.innerWidth > window.innerHeight

/** Ahead of the game (from the zoo, while it is idle): the backdrop and sprites, decoded. */
export function warmPenguin(): Promise<void> {
  return warmImages([landscape() ? skyLandscape : skyPortrait, farHills, penguinSrc, bumpSrc, splashSrc])
}

interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  star: boolean
  /** A chunk of burst snow: a tumbling rounded lump. */
  chunk?: boolean
  rot?: number
  spin?: number
}

function image(src: string): HTMLImageElement {
  const img = new Image()
  img.decoding = 'async'
  img.src = src
  return img
}

const ease = (t: number) => 1 - (1 - t) ** 3

export function createPenguinGame(api: GameApi): RunningGame {
  const course: Course = buildCourse(level1())
  const search = typeof window === 'undefined' ? '' : window.location.search
  let stored: string | null
  try {
    stored = window.localStorage.getItem(LABELS_KEY)
  } catch {
    stored = null
  }
  const labels = labelsChoice(search, import.meta.env.DEV, stored)
  try {
    if (labels.store === '1') window.localStorage.setItem(LABELS_KEY, '1')
    if (labels.store === '0') window.localStorage.removeItem(LABELS_KEY)
  } catch {
    // Private mode: the query still works for this visit.
  }
  const from = labels.on ? devStart(search, course) : undefined

  let root: HTMLDivElement | null = null
  let canvas: HTMLCanvasElement | null = null
  let g: CanvasRenderingContext2D | null = null
  let sky: HTMLDivElement | null = null
  let far: HTMLDivElement | null = null
  let strip: HTMLDivElement | null = null
  let observer: ResizeObserver | null = null
  let raf = 0
  let last = 0
  let acc = 0
  let alive = false
  let winTimer = 0

  const s: SkiState = startState(course, K, from)
  const sprites = { penguin: image(penguinSrc), bump: image(bumpSrc), splash: image(splashSrc) }
  let bits: Bit[] = []
  /** Ski trail points (world), newest last; each remembers how fast he was going when it was laid. */
  let trail: Array<{ x: number; y: number; t: number; v: number }> = []
  /** Wind wisps behind him (world), only when he is going fast. */
  let wisps: Array<{ x: number; y: number; life: number; max: number; len: number }> = []
  let W = 0
  let H = 0
  let dpr = 1
  let scale = 1
  let camH = Number.NaN
  let squash = 0
  let stretch = 0
  let tilt = 0
  let lean = 0
  let flash = 0
  let clock = 0
  let stripText = ''

  const reduced = () => api.reducedMotion()

  // ── Camera (game-local) ─────────────────────────────────────────────────────────────────────────────
  const anchorX = () => W * K.anchorX
  const anchorY = () => H * (W > H ? K.anchorYLandscape : K.anchorYPortrait)
  const sx = (x: number) => anchorX() + (x - s.x) * scale
  const sy = (y: number) => anchorY() + (camH - y) * scale
  const groundOr = (x: number) => course.ground(x) ?? course.iceTop

  function cameraTarget(): number {
    const here = groundOr(s.x)
    const ahead = course.base(Math.min(course.end, s.x + K.lookAhead))
    let target = (here + ahead) / 2
    // Keep him on screen at the top of a big jump.
    const room = (anchorY() - K.penguinHeight * scale * 2.1) / scale
    target = Math.max(target, s.y - room)
    return target
  }

  // ── Juice (natural only: never a cue) ───────────────────────────────────────────────────────────────
  function puff(x: number, y: number, count: number, spread: number, color = '#ffffff') {
    const n = reduced() ? Math.ceil(count / 2) : count
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.1 + Math.random() * 0.8)
      const v = spread * (0.4 + Math.random() * 0.8)
      bits.push({ x, y, vx: Math.cos(a) * v * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * v, life: 0, max: 0.35 + Math.random() * 0.3, size: 2 + Math.random() * 2.5, color, star: false })
    }
  }

  function spray(dt: number) {
    if (s.mode !== 'ski') return
    if (s.speed < 20) return
    // More and bigger spray when he is faster; it is just snow, never a "fast enough" sign.
    const fast = s.speed / 150
    const rate = s.speed * (reduced() ? K.sprayRate * 0.4 : K.sprayRate) * fast
    let n = rate * dt
    const tail = s.x - K.penguinHeight * PENGUIN.aspect * 0.32
    while (n > 0) {
      if (n < 1 && Math.random() > n) break
      n -= 1
      bits.push({
        x: tail + Math.random() * 6,
        y: groundOr(tail) + 1,
        vx: -s.speed * (0.05 + Math.random() * 0.3),
        vy: 30 + Math.random() * (30 + s.speed * 0.35),
        life: 0,
        max: 0.25 + Math.random() * 0.25 * fast,
        size: 1 + 1.4 * fast + Math.random() * 1.5 * fast,
        color: '#ffffff',
        star: false,
      })
    }
  }

  function sparkles() {
    const n = reduced() ? 6 : 16
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const v = 60 + Math.random() * 90
      bits.push({ x: s.x, y: s.y + K.penguinHeight * 0.55, vx: Math.cos(a) * v + s.speed * 0.6, vy: Math.sin(a) * v, life: 0, max: 0.45 + Math.random() * 0.3, size: 3 + Math.random() * 3, color: Math.random() < 0.5 ? '#fff6c8' : '#ffe27a', star: true })
    }
  }

  function crown() {
    const n = reduced() ? 10 : 26
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.15 + Math.random() * 0.7)
      const v = 140 + Math.random() * 220
      bits.push({ x: s.x + (Math.random() - 0.5) * 20, y: course.waterY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.5 + Math.random() * 0.4, size: 2.5 + Math.random() * 3.5, color: Math.random() < 0.6 ? '#8fd6f5' : '#ffffff', star: false })
    }
  }

  /** He plowed through a bump: it bursts in white snow chunks and spray, thrown up and forward. */
  function burstBump(x: number) {
    const y = course.base(x) + K.bumpHeight * 0.6
    const n = reduced() ? 9 : 22
    for (let i = 0; i < n; i++) {
      bits.push({
        x: x + (Math.random() - 0.3) * 24,
        y: y + Math.random() * 8,
        vx: s.speed * (0.55 + Math.random() * 0.5) + (Math.random() - 0.5) * 120,
        vy: 150 + Math.random() * 220,
        life: 0,
        max: 0.6 + Math.random() * 0.35,
        size: 3.5 + Math.random() * 4,
        color: Math.random() < 0.75 ? '#ffffff' : '#e4f1fb',
        star: false,
        chunk: true,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 14,
      })
    }
    puff(x, y, reduced() ? 8 : 18, 150)
    // A spray of fine snow thrown forward with him.
    for (let i = 0; i < (reduced() ? 6 : 16); i++) {
      bits.push({ x, y, vx: s.speed * (0.7 + Math.random() * 0.4), vy: 60 + Math.random() * 160, life: 0, max: 0.4 + Math.random() * 0.3, size: 1.5 + Math.random() * 2, color: '#ffffff', star: false })
    }
  }

  function moveBits(dt: number) {
    for (const b of bits) {
      b.life += dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.vy -= (b.star ? 120 : 700) * dt
      if (b.rot !== undefined) b.rot += (b.spin ?? 0) * dt
    }
    bits = bits.filter((b) => b.life < b.max)
  }

  /**
   * The speed read, natural skiing only (never a meter, a number or a "fast enough" cue): a ski trail
   * laid behind him on the snow for trailTime seconds, so it is longer when he is faster, and thicker
   * too; and soft wind wisps streaming off him only above wispFrom, more and longer the faster he goes.
   */
  function trails(dt: number) {
    const skiing = s.mode === 'ski' && s.speed > 1
    if (skiing) {
      const tail = s.x - K.penguinHeight * PENGUIN.aspect * 0.3
      trail.push({ x: tail, y: groundOr(tail), t: clock, v: s.speed })
    }
    trail = trail.filter((p) => clock - p.t < K.trailTime)
    for (const w of wisps) {
      w.life += dt
      w.x += s.speed * 0.35 * dt
    }
    wisps = wisps.filter((w) => w.life < w.max)
    const over = s.mode === 'ski' || s.mode === 'air' ? s.speed - K.wispFrom : 0
    if (over > 0 && !reduced()) {
      let n = over * 0.05 * dt
      while (n > 0) {
        if (n < 1 && Math.random() > n) break
        n -= 1
        wisps.push({
          x: s.x - 12 - Math.random() * 30,
          y: s.y + 8 + Math.random() * K.penguinHeight * 0.9,
          life: 0,
          max: 0.28 + Math.random() * 0.2,
          len: 14 + over * (0.18 + Math.random() * 0.12),
        })
      }
    }
  }

  function drawTrail(ctx: CanvasRenderingContext2D) {
    if (trail.length < 2) return
    ctx.lineCap = 'round'
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1]!
      const b = trail[i]!
      if (b.x - a.x > 40) continue
      const fade = 1 - (clock - b.t) / K.trailTime
      const fast = Math.min(1.2, b.v / 375)
      // A groove pressed into the snow cap.
      ctx.strokeStyle = `rgba(100,150,205,${0.7 * fade})`
      ctx.lineWidth = Math.max(1.5, K.trailWidth * fast * fade) * scale
      ctx.beginPath()
      ctx.moveTo(sx(a.x), sy(a.y) - 1)
      ctx.lineTo(sx(b.x), sy(b.y) - 1)
      ctx.stroke()
      // Kicked-up snow just above it, lifting a little more the faster he went.
      const lift = (clock - b.t) * 30 * fast * scale
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * fade})`
      ctx.lineWidth = Math.max(1, K.trailWidth * 1.3 * fast * fade) * scale
      ctx.beginPath()
      ctx.moveTo(sx(a.x), sy(a.y) - 3 * scale - lift)
      ctx.lineTo(sx(b.x), sy(b.y) - 3 * scale - lift)
      ctx.stroke()
    }
  }

  function drawWisps(ctx: CanvasRenderingContext2D) {
    ctx.lineCap = 'round'
    for (const w of wisps) {
      const p = w.life / w.max
      const x = sx(w.x)
      const y = sy(w.y)
      const len = w.len * scale * (0.6 + 0.4 * Math.sin(p * Math.PI))
      const a = Math.sin(p * Math.PI)
      for (const [color, width, dy] of [
        [`rgba(120,170,215,${0.35 * a})`, 3, 1.5],
        [`rgba(255,255,255,${0.9 * a})`, 2, 0],
      ] as const) {
        ctx.strokeStyle = color
        ctx.lineWidth = width * scale
        ctx.beginPath()
        ctx.moveTo(x, y + dy * scale)
        ctx.quadraticCurveTo(x - len * 0.5, y - 3 * scale + dy * scale, x - len, y + (1 + dy) * scale)
        ctx.stroke()
      }
    }
  }

  // ── Events → feel and sound ─────────────────────────────────────────────────────────────────────────
  function react(events: SkiEvent[]) {
    for (const e of events) {
      if (e.type === 'hop') {
        stretch = 0.14
        api.play('whoosh')
        puff(s.x, s.y, 6, 60)
      } else if (e.type === 'land') {
        squash = e.hard ? 0.2 : 0.14
        api.play('crunch', e.hard ? 0.8 : 1)
        puff(s.x, s.y, e.hard ? 14 : 8, e.hard ? 120 : 80)
      } else if (e.type === 'bump') {
        api.play('crunch', 0.7)
        burstBump(e.x)
      } else if (e.type === 'wall') {
        // Bonk into the wall: a soft thud and a snow puff. Never a fail; he waits for the next hop.
        squash = 0.22
        api.play('crunch', 0.55)
        api.play('boop', 0.8)
        puff(s.x + K.wallStandOff, s.y + 20, 12, 90)
      } else if (e.type === 'launch') {
        stretch = 0.18
        api.play('whoosh', 0.8)
        if (e.lip) api.play('whoosh', 1.2)
        puff(s.x, s.y, 10, 110)
      } else if (e.type === 'trick') {
        api.play('chime')
        sparkles()
      } else if (e.type === 'splash') {
        api.play('splash')
        window.setTimeout(() => alive && api.play('happy'), 380)
        crown()
      } else if (e.type === 'restart') {
        // Instant restart: the camera jumps back with him; a soft flash hides the cut.
        bits = []
        trail = []
        wisps = []
        camH = cameraTarget()
        flash = reduced() ? 0 : 0.2
      } else if (e.type === 'won') {
        winTimer = window.setTimeout(() => {
          if (alive) api.onWin()
        }, K.winPause * 1000)
      }
    }
  }

  function onTap(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    react(tap(s, course))
  }

  function onKey(event: KeyboardEvent) {
    if (event.repeat || (event.key !== ' ' && event.key !== 'ArrowUp')) return
    if (event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    react(tap(s, course))
  }

  // ── Drawing ─────────────────────────────────────────────────────────────────────────────────────────
  function resize() {
    if (!root || !canvas || !g) return
    W = root.clientWidth
    H = root.clientHeight
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    scale = Math.min(K.maxScale, Math.max(K.minScale, Math.min(W, H) / K.baseShortSide))
    if (sky) sky.style.backgroundImage = `url("${W > H ? skyLandscape : skyPortrait}")`
    if (Number.isNaN(camH)) camH = cameraTarget()
    draw()
  }

  function placeBackdrop() {
    if (!far) return
    // The far hills fill the screen from a little above the run down to the bottom, behind the shallow
    // ice slab, slightly hazed, and pan once across their width over the whole run (no repeat, so no
    // seam). Temporary backdrop.
    const fs = Math.max(1, (W * 1.3) / (FAR.w * FAR.px), (H - anchorY() + 90 * scale) / (FAR.h * FAR.px))
    const fw = FAR.w * FAR.px * fs
    const fh = FAR.h * FAR.px * fs
    const top = H - fh
    const pan = (fw - W) * Math.min(1, Math.max(0, s.x / course.end))
    far.style.top = `${Math.round(top)}px`
    far.style.height = `${Math.round(fh)}px`
    far.style.backgroundSize = `${fw}px ${fh}px`
    far.style.backgroundPositionX = `${-Math.round(pan)}px`
  }

  function surfacePath(from: number, to: number, stepPx = 4): Array<[number, number]> {
    const pts: Array<[number, number]> = []
    const dx = stepPx / scale
    for (let x = from; x < to; x += dx) {
      const y = floor(x)
      if (y !== null) pts.push([sx(x), sy(y)])
    }
    const y = floor(to)
    if (y !== null) pts.push([sx(to), sy(y)])
    return pts
  }

  /** The snow surface without the walls (they are drawn as their own blocks). */
  function floor(x: number): number | null {
    for (const w of course.walls) if (x >= w.x && x <= w.back) return course.base(x)
    return course.ground(x)
  }

  function drawWalls(ctx: CanvasRenderingContext2D) {
    for (const w of course.walls) {
      const x0 = sx(w.x)
      const x1 = sx(w.back)
      if (x1 < -20 || x0 > W + 20) continue
      const top = sy(w.top)
      const r = 7 * scale
      // A block of packed ice standing on the slope (temporary art, same ice language as the slab).
      const fill = ctx.createLinearGradient(x0, top, x1, sy(course.base(w.back)))
      fill.addColorStop(0, '#d9eefb')
      fill.addColorStop(1, '#9fcbe9')
      ctx.beginPath()
      ctx.moveTo(x0, sy(course.base(w.x)) + 4 * scale)
      ctx.lineTo(x0, top + r)
      ctx.quadraticCurveTo(x0, top, x0 + r, top)
      ctx.lineTo(x1 - r, top)
      ctx.quadraticCurveTo(x1, top, x1, top + r)
      ctx.lineTo(x1, sy(course.base(w.back)) + 4 * scale)
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = 'rgba(110,160,210,0.75)'
      ctx.lineWidth = 2 * scale
      ctx.stroke()
      // Ice lines on the face and a snow cap on top.
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.lineWidth = 1.5 * scale
      ctx.beginPath()
      ctx.moveTo(x0 + 6 * scale, top + 12 * scale)
      ctx.lineTo(x0 + 6 * scale, sy(course.base(w.x)) - 6 * scale)
      ctx.moveTo(x0 + 14 * scale, top + 20 * scale)
      ctx.lineTo(x0 + 14 * scale, sy(course.base(w.x)) - 10 * scale)
      ctx.stroke()
      ctx.strokeStyle = '#fbfdff'
      ctx.lineWidth = 7 * scale
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x0 + 2 * scale, top + 1 * scale)
      ctx.lineTo(x1 - 2 * scale, top + 1 * scale)
      ctx.stroke()
    }
  }

  function drawSlope(ctx: CanvasRenderingContext2D, left: number, right: number) {
    const { gap, ramp } = course
    const parts: Array<[number, number]> = []
    if (left < gap.start) parts.push([left, Math.min(right, gap.start)])
    if (right > gap.end) parts.push([Math.max(left, gap.end), right])
    const depth = K.iceSlabDepth * scale
    for (const [a, b] of parts) {
      const pts = surfacePath(a, b)
      if (pts.length < 2) continue
      // A shallow ice slab under the run (not a mountain down to the screen bottom).
      const ys = pts.map(([, y]) => y)
      const body = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys) + depth)
      body.addColorStop(0, '#eaf5fd')
      body.addColorStop(1, '#b4d3ec')
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i]![0], pts[i]![1] + depth)
      ctx.closePath()
      ctx.fillStyle = body
      ctx.fill()
      // Its soft underside.
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + depth) : ctx.moveTo(x, y + depth)))
      ctx.strokeStyle = 'rgba(120,165,210,0.7)'
      ctx.lineWidth = 3 * scale
      ctx.stroke()
      // Soft strata in the cut-away ice.
      ctx.lineWidth = 2
      for (const [d, alpha] of [
        [0.36, 0.5],
        [0.7, 0.32],
      ] as const) {
        ctx.beginPath()
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + d * depth) : ctx.moveTo(x, y + d * depth)))
        ctx.strokeStyle = `rgba(255,255,255,${alpha})`
        ctx.stroke()
      }
      // Cliff faces at the gap.
      ctx.lineWidth = 3 * scale
      ctx.strokeStyle = 'rgba(120,170,215,0.55)'
      if (b === gap.start) {
        ctx.beginPath()
        ctx.moveTo(sx(gap.start), sy(course.iceTop))
        ctx.lineTo(sx(gap.start), sy(course.iceTop) + depth)
        ctx.stroke()
      }
      if (a === gap.end) {
        ctx.beginPath()
        ctx.moveTo(sx(gap.end), sy(course.iceTop))
        ctx.lineTo(sx(gap.end), sy(course.iceTop) + depth)
        ctx.stroke()
      }
      // Snow cap (not over the ramp, which has its own packed-ice top).
      const cap = pts.filter(([x]) => x <= sx(ramp.start) + 1 || x >= sx(ramp.lip) + 1)
      const runs: Array<Array<[number, number]>> = []
      let run: Array<[number, number]> = []
      let prev = Number.NEGATIVE_INFINITY
      for (const p of cap) {
        if (p[0] - prev > 12 * scale && run.length) {
          runs.push(run)
          run = []
        }
        run.push(p)
        prev = p[0]
      }
      if (run.length) runs.push(run)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (const r of runs) {
        if (r.length < 2) continue
        ctx.beginPath()
        r.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 4 * scale) : ctx.moveTo(x, y + 4 * scale)))
        ctx.strokeStyle = 'rgba(130,175,215,0.45)'
        ctx.lineWidth = 7 * scale
        ctx.stroke()
        ctx.beginPath()
        r.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
        ctx.strokeStyle = '#fbfdff'
        ctx.lineWidth = 9 * scale
        ctx.stroke()
      }
    }
  }

  function drawRamp(ctx: CanvasRenderingContext2D) {
    const { ramp } = course
    if (sx(ramp.lip) < -40 || sx(ramp.start) > W + 40) return
    const top: Array<[number, number]> = []
    for (let x = ramp.start; x <= ramp.lip; x += 3) top.push([sx(x), sy(course.ground(x)!)])
    top.push([sx(ramp.lip), sy(course.ground(ramp.lip)!)])
    ctx.beginPath()
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    for (let x = ramp.lip; x >= ramp.start; x -= 6) ctx.lineTo(sx(x), sy(course.base(x)) + 6 * scale)
    ctx.closePath()
    const fill = ctx.createLinearGradient(sx(ramp.start), 0, sx(ramp.lip), 0)
    fill.addColorStop(0, '#bfeef2')
    fill.addColorStop(1, '#6fd0dd')
    ctx.fillStyle = fill
    ctx.fill()
    // Packed-ice lines and the white lip.
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'
    ctx.lineWidth = 1.6 * scale
    for (const d of [10, 20]) {
      ctx.beginPath()
      top.forEach(([x, y], i) => {
        const yy = y + d * scale * (i / top.length)
        if (i) ctx.lineTo(x, yy)
        else ctx.moveTo(x, yy)
      })
      ctx.stroke()
    }
    ctx.beginPath()
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4 * scale
    ctx.stroke()
  }

  function drawWater(ctx: CanvasRenderingContext2D) {
    const { gap } = course
    const x0 = sx(gap.start)
    const x1 = sx(gap.end)
    if (x1 < 0 || x0 > W) return
    const top = sy(course.waterY)
    // The sea fills the gap a little deeper than the slab's underside.
    const bottom = sy(course.iceTop) + K.seaDepth * scale
    const fill = ctx.createLinearGradient(0, top, 0, bottom)
    fill.addColorStop(0, '#7ccbef')
    fill.addColorStop(1, '#3d97d4')
    ctx.beginPath()
    ctx.moveTo(x0, bottom)
    for (let x = x0; x <= x1; x += 3) ctx.lineTo(x, top + Math.sin(x * 0.08 + clock * 3) * 2.5 * scale)
    ctx.lineTo(x1, bottom)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.beginPath()
    for (let x = x0; x <= x1; x += 3) {
      const y = top + Math.sin(x * 0.08 + clock * 3) * 2.5 * scale
      if (x === x0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 3 * scale
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 3 * scale
    for (const f of [0.25, 0.65]) {
      const gx = x0 + (x1 - x0) * f
      ctx.beginPath()
      ctx.moveTo(gx - 12 * scale, top + 34 * scale)
      ctx.lineTo(gx + 12 * scale, top + 18 * scale)
      ctx.stroke()
    }
  }

  function drawBumps(ctx: CanvasRenderingContext2D) {
    const img = sprites.bump
    for (const b of course.bumps) {
      const x = sx(b.x)
      const reach = (b.width / 2) * scale + 40
      if (x < -reach || x > W + reach) continue
      const w = b.width * 1.12 * scale
      // A long bump is the same sprite stretched (same height as a bump).
      const h = (K.bumpWidth * 1.12 * scale) / BUMP.aspect
      const burst = s.burst.includes(b.id)
      ctx.save()
      ctx.translate(x, sy(course.base(b.x)) + 4 * scale)
      ctx.rotate(-course.angle(b.x))
      if (burst) {
        // Plowed through: a low, broken mound with lumps of snow left around it.
        ctx.globalAlpha = 0.85
        if (img.complete && img.naturalWidth) ctx.drawImage(img, -w / 2, -h * 0.4, w, h * 0.4)
        ctx.globalAlpha = 1
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = 'rgba(140,180,215,0.6)'
        ctx.lineWidth = 1 * scale
        const lumps = Math.max(5, Math.round(b.width / 14))
        for (let i = 0; i < lumps; i++) {
          const u = ((i * 37) % 100) / 100
          const lx = (u - 0.5) * (w + 16 * scale)
          const ly = -h * 0.35 - ((i * 53) % 7) * scale
          const lr = (2.5 + ((i * 29) % 4)) * scale
          ctx.beginPath()
          ctx.ellipse(lx, ly, lr * 1.3, lr, (i % 3) * 0.6, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        }
      } else if (img.complete && img.naturalWidth) ctx.drawImage(img, -w / 2, -h, w, h)
      else {
        ctx.beginPath()
        ctx.ellipse(0, 0, w / 2, h, 0, Math.PI, 0)
        ctx.fillStyle = '#f4f8fc'
        ctx.fill()
      }
      ctx.restore()
    }
  }

  /** F1 finish gate (temporary art): two short ice posts with a rope between them and a flag. */
  function gatePost(ctx: CanvasRenderingContext2D, x: number, depth: number) {
    const w = 12 * scale * (1 - depth * 0.2)
    const h = 56 * scale * (1 - depth * 0.15)
    const base = sy(course.base(course.gate.x)) - depth * 10 * scale + 3 * scale
    const fill = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
    fill.addColorStop(0, depth ? '#cfe5f5' : '#e2f2fc')
    fill.addColorStop(1, depth ? '#93bfe0' : '#a6cfec')
    ctx.beginPath()
    ctx.roundRect(x - w / 2, base - h, w, h, [w / 2, w / 2, 2 * scale, 2 * scale])
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,160,210,0.75)'
    ctx.lineWidth = 1.5 * scale
    ctx.stroke()
    ctx.fillStyle = '#fbfdff'
    ctx.beginPath()
    ctx.ellipse(x, base - h + 2 * scale, w * 0.62, 3.5 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    return { top: base - h }
  }

  function drawGateBack(ctx: CanvasRenderingContext2D) {
    const x = sx(course.gate.x)
    if (x < -60 || x > W + 60) return
    gatePost(ctx, x + 14 * scale, 1)
  }

  function drawGateFront(ctx: CanvasRenderingContext2D) {
    const x = sx(course.gate.x)
    if (x < -60 || x > W + 60) return
    const back = { x: x + 14 * scale, top: sy(course.base(course.gate.x)) - 10 * scale + 3 * scale - 56 * 0.85 * scale }
    const { top } = gatePost(ctx, x, 0)
    // A soft rope between the post tops, and a coral flag on the front post.
    ctx.strokeStyle = 'rgba(214,92,72,0.9)'
    ctx.lineWidth = 2 * scale
    ctx.beginPath()
    ctx.moveTo(x, top + 6 * scale)
    ctx.quadraticCurveTo((x + back.x) / 2, top + 14 * scale, back.x, back.top + 6 * scale)
    ctx.stroke()
    ctx.strokeStyle = '#7a5a46'
    ctx.lineWidth = 2 * scale
    ctx.beginPath()
    ctx.moveTo(x, top + 2 * scale)
    ctx.lineTo(x, top - 26 * scale)
    ctx.stroke()
    const wave = Math.sin(clock * 6) * 2 * scale
    ctx.fillStyle = '#e8644f'
    ctx.beginPath()
    ctx.moveTo(x, top - 26 * scale)
    ctx.quadraticCurveTo(x + 12 * scale, top - 24 * scale + wave, x + 22 * scale, top - 20 * scale + wave)
    ctx.quadraticCurveTo(x + 12 * scale, top - 15 * scale + wave, x, top - 13 * scale)
    ctx.closePath()
    ctx.fill()
  }

  function drawPenguin(ctx: CanvasRenderingContext2D) {
    if (s.mode === 'splash') return
    const img = sprites.penguin
    const h = K.penguinHeight * scale
    const w = h * PENGUIN.aspect
    // Lean with the slope on the snow; in the air, ease toward the flight line.
    const want = s.mode === 'air' ? Math.atan2(s.vy, Math.max(60, s.speed)) * 0.35 : course.angle(s.x)
    tilt += (want - tilt) * 0.25
    let rot = -tilt
    // A natural tuck forward when he is going fast (skiing, not a meter).
    if (s.mode === 'ski') lean += (K.speedLean * Math.min(1, Math.max(0, (s.speed - 150) / 225)) - lean) * 0.1
    rot += lean
    if (s.wobble > 0) {
      // A small rock of the body: wobbleRate rocks per second, easing out over the wobble.
      const t = Math.max(0, K.wobbleTime - s.wobble)
      rot += Math.sin(2 * Math.PI * K.wobbleRate * t) * K.wobbleAngle * Math.sqrt(s.wobble / K.wobbleTime)
    }
    const sqY = 1 - squash + stretch
    const sqX = 1 + squash * 0.6 - stretch * 0.4
    ctx.save()
    ctx.translate(sx(s.x), sy(s.y))
    ctx.rotate(rot)
    if (s.trick >= 0) {
      // Flip around his middle (visual only).
      const turn = ease(Math.min(1, s.trick / K.trickTime)) * Math.PI * 2
      ctx.translate(0, -h / 2)
      ctx.rotate(-turn)
      ctx.translate(0, h / 2)
    }
    ctx.scale(sqX, sqY)
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -w * PENGUIN.footX, -h, w, h)
    ctx.restore()
  }

  /** The splash cutout with its square block of clay water faded out below the water line (made once). */
  let splashCut: HTMLCanvasElement | null = null
  function splashPicture(): HTMLCanvasElement | null {
    const img = sprites.splash
    if (splashCut || !img.complete || !img.naturalWidth) return splashCut
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const x = c.getContext('2d')
    if (!x) return null
    x.drawImage(img, 0, 0)
    x.globalCompositeOperation = 'destination-in'
    const fade = x.createLinearGradient(0, 0, 0, c.height)
    fade.addColorStop(0, '#000')
    fade.addColorStop(SPLASH.waterAt + 0.03, '#000')
    fade.addColorStop(SPLASH.waterAt + 0.14, 'rgba(0,0,0,0)')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = fade
    x.fillRect(0, 0, c.width, c.height)
    splashCut = c
    return c
  }

  function drawSplash(ctx: CanvasRenderingContext2D) {
    if (s.mode !== 'splash') return
    const img = splashPicture()
    if (!img) return
    const t = s.splashT
    const h = K.penguinHeight * 1.85 * scale
    const w = h * SPLASH.aspect
    const rise = ease(Math.min(1, t / 0.22))
    // Goggles-and-all shake-off once he has popped up.
    const shakeT = t - 0.35
    const shake = shakeT > 0 && shakeT < 0.55 && !reduced() ? Math.sin(shakeT * 46) * 3 * scale * (1 - shakeT / 0.55) : 0
    const fade = Math.max(0, Math.min(1, (K.splashTime - t) / 0.18))
    const cx = Math.min(sx(course.gap.end) - w * 0.3, Math.max(sx(course.gap.start) + w * 0.3, sx(s.x)))
    ctx.save()
    ctx.globalAlpha = fade
    ctx.beginPath()
    // Below the water line only the gap shows him; above it the droplets may spill over the cliffs.
    ctx.rect(sx(course.gap.start), -10, sx(course.gap.end) - sx(course.gap.start), H + 20)
    ctx.clip()
    ctx.translate(cx + shake, sy(course.waterY) + (1 - rise) * h * 0.55)
    ctx.rotate(shake * 0.01)
    ctx.drawImage(img, -w / 2, -h * SPLASH.waterAt, w, h)
    ctx.restore()
  }

  function drawBits(ctx: CanvasRenderingContext2D) {
    for (const b of bits) {
      const a = 1 - b.life / b.max
      ctx.globalAlpha = Math.max(0, a)
      ctx.fillStyle = b.color
      const x = sx(b.x)
      const y = sy(b.y)
      const r = b.size * scale * (b.star ? 1 : 0.6 + a * 0.4)
      if (b.chunk) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(b.rot ?? 0)
        ctx.beginPath()
        ctx.roundRect(-r, -r * 0.8, r * 2, r * 1.6, r * 0.6)
        ctx.fill()
        ctx.strokeStyle = `rgba(130,175,215,${0.6 * a})`
        ctx.lineWidth = 1 * scale
        ctx.stroke()
        ctx.restore()
        continue
      }
      ctx.beginPath()
      if (b.star) {
        for (let i = 0; i < 8; i++) {
          const rr = i % 2 ? r * 0.42 : r
          const ang = (i / 8) * Math.PI * 2 + b.life * 4
          ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr)
        }
        ctx.closePath()
      } else ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function pill(ctx: CanvasRenderingContext2D, text: string, x: number, yAt: number, strong: boolean) {
    // Never above the top strip.
    const y = Math.max(64, yAt)
    ctx.font = '600 11px Fredoka, system-ui, sans-serif'
    const w = ctx.measureText(text).width + 12
    const h = 18
    ctx.fillStyle = strong ? 'rgba(214,72,58,0.92)' : 'rgba(30,48,80,0.78)'
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - h, w, h, 9)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, y - h / 2 + 0.5)
    ctx.strokeStyle = 'rgba(30,48,80,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, y + 8)
    ctx.stroke()
  }

  function drawLabels(ctx: CanvasRenderingContext2D, left: number, right: number) {
    const lift = 18
    for (const sp of course.slopes) {
      // A slope piece is long: its label repeats along it so it can always be pointed at.
      for (let x = sp.start + 60; x < sp.end - 200; x += 900) {
        if (x < left - 40 || x > right + 40) continue
        pill(ctx, sp.id, sx(x), sy(course.base(x) + 115) - lift, false)
      }
    }
    for (const b of course.bumps) {
      if (b.x < left - 60 || b.x > right + 60) continue
      const text = course.labels.find((l) => l.id === b.id)?.text ?? b.id
      pill(ctx, text, sx(b.x), sy(course.base(b.x) + 80) - lift, s.lastHit === b.id)
    }
    const r = course.ramp
    if (r.lip > left - 60 && r.start < right + 60) pill(ctx, r.id, sx((r.start + r.lip) / 2), sy(course.ground(r.lip)! + 80) - lift, false)
    for (const w of course.walls) {
      if (w.back < left - 60 || w.x > right + 60) continue
      pill(ctx, `${w.id} wall`, sx((w.x + w.back) / 2), sy(w.top + 70) - lift, s.lastHit === w.id)
    }
    const gt = course.gate
    if (gt.x > left - 60 && gt.x < right + 60) pill(ctx, `${gt.id} gate`, sx(gt.x + 7), sy(course.iceTop + 110) - lift, false)
    const gp = course.gap
    if (gp.end > left - 60 && gp.start < right + 60) pill(ctx, gp.id, sx((gp.start + gp.end) / 2), sy(course.iceTop + 80) - lift, s.lastHit === gp.id)
  }

  function updateStrip() {
    if (!strip) return
    const here = currentPiece(s, course)
    const order = orderStrip(course)
      .split(' ')
      .map((id) => (id === here ? `[${id}]` : id))
      .join(' ')
    const lastItem = s.lastHit ? course.labels.find((l) => l.id === s.lastHit) : undefined
    const text = `L${course.level}  ${order}${lastItem ? `  ·  last: L${course.level} ${lastItem.text}${lastItem.id.startsWith('G') ? ' (splash)' : ' (hit)'}` : ''}`
    if (text !== stripText) {
      stripText = text
      strip.textContent = text
    }
  }

  function draw() {
    const ctx = g
    if (!ctx || !W || !H) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    const left = s.x - anchorX() / scale - 20
    const right = s.x + (W - anchorX()) / scale + 20
    drawWater(ctx)
    drawSplash(ctx)
    drawSlope(ctx, left, right)
    drawRamp(ctx)
    drawBumps(ctx)
    drawWalls(ctx)
    drawGateBack(ctx)
    drawTrail(ctx)
    drawBits(ctx)
    drawWisps(ctx)
    drawPenguin(ctx)
    drawGateFront(ctx)
    if (labels.on) drawLabels(ctx, left, right)
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, flash / 0.2) * 0.8})`
      ctx.fillRect(0, 0, W, H)
    }
    placeBackdrop()
    if (labels.on) updateStrip()
  }

  function frame(now: number) {
    if (!alive) return
    raf = window.requestAnimationFrame(frame)
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0)
    last = now
    if (document.hidden) return
    acc += dt
    while (acc >= SIM_DT) {
      acc -= SIM_DT
      react(step(s, course, SIM_DT))
    }
    clock += dt
    squash = Math.max(0, squash - dt * 1.2)
    stretch = Math.max(0, stretch - dt * 1.0)
    flash = Math.max(0, flash - dt)
    spray(dt)
    moveBits(dt)
    trails(dt)
    if (s.mode !== 'splash') {
      const target = cameraTarget()
      camH = Number.isNaN(camH) ? target : camH + (target - camH) * (1 - Math.exp(-K.cameraEase * dt))
    }
    draw()
  }

  function begin() {
    if (!alive || raf) return
    last = 0
    raf = window.requestAnimationFrame(frame)
  }

  return {
    mount(stage: HTMLElement) {
      alive = true
      root = document.createElement('div')
      root.className = 'ski-game'
      root.setAttribute('aria-hidden', 'true')
      sky = document.createElement('div')
      sky.className = 'ski-sky'
      far = document.createElement('div')
      far.className = 'ski-far'
      far.style.backgroundImage = `url("${farHills}")`
      const haze = document.createElement('div')
      haze.className = 'ski-haze'
      canvas = document.createElement('canvas')
      canvas.className = 'ski-canvas'
      g = canvas.getContext('2d')
      root.append(sky, far, haze, canvas)
      if (labels.on) {
        strip = document.createElement('div')
        strip.className = 'ski-dev'
        root.append(strip)
      }
      stage.append(root)
      root.addEventListener('pointerdown', onTap)
      window.addEventListener('keydown', onKey)
      observer = new ResizeObserver(() => resize())
      observer.observe(root)
      resize()
      // He is already sliding when the level shows; wait only for his picture (warmed from the zoo).
      void Promise.race([Promise.all(Object.values(sprites).map((img) => img.decode().catch(() => undefined))), new Promise((r) => window.setTimeout(r, 1200))]).then(begin)
    },
    unmount() {
      alive = false
      window.cancelAnimationFrame(raf)
      raf = 0
      window.clearTimeout(winTimer)
      observer?.disconnect()
      window.removeEventListener('keydown', onKey)
      root?.removeEventListener('pointerdown', onTap)
      root?.remove()
      root = null
      canvas = null
      g = null
    },
    // No guiding help: there is never anything for the idle hand to point at.
    hintEl: () => null,
  }
}
