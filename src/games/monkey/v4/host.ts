/**
 * What the new Phase 1 levels (twins, track, pattern, steer) share: the scene painting, the monkey on
 * its log, balloons, the spoken cue, the 4 s idle wiggle and the banana that flies to his hand.
 * L1, L2 and L7 (pop, climb) do not use this: they are today's v3 code.
 */
import { SCENE_SRC } from '../../../assets/scenes.ts'
import type { Rig } from '../../../fx/rive.ts'
import { HOLD_FIST, MONKEY_BOX, SEAT_LINE } from '../../../fx/monkeyRig.ts'
import type { GameApi } from '../../types.ts'
import { COLOR_HEX, balloonSvg } from '../art.ts'
import type { LevelDef } from '../levels.ts'
import type { BalloonColor, BalloonShape } from '../logic.ts'

const V4 = import.meta.glob('../../../../art/v1/games/monkey/v4/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

/** A production picture from art/v1/games/monkey/v4 (the WebP sibling). */
export function v4Art(name: string): string {
  const key = Object.keys(V4).find((path) => path.endsWith(`/monkey/v4/${name}.webp`))
  if (!key) throw new Error(`Missing monkey v4 art ${name}`)
  return V4[key]!
}

export interface V4Context {
  api: GameApi
  /** The .monkey-game element (empty, in play mode). */
  root: HTMLElement
  /** The monkey-v4 rig, already built. */
  rig: Rig
  def: LevelDef
  /** First time this level is played this session: the monkey shows the verb once. */
  firstTime: boolean
  /** The level is done (stars 1–3). */
  finish(stars: number): void
}

export interface V4Level {
  stop(): void
}

/** The flat scene paintings from main (portrait + -land), cropped like background-size: cover. */
const PAINTING = {
  snow: { portrait: SCENE_SRC.snow, land: SCENE_SRC.snowLand },
  candy: { portrait: SCENE_SRC.candy, land: SCENE_SRC.candyLand },
  night: { portrait: SCENE_SRC.night, land: SCENE_SRC.nightLand },
} as const
export type Painting = keyof typeof PAINTING
/** Top of the log (snow, candy) or the grass (night) under the monkey, as a share of the picture's height. */
const SEAT = {
  snow: { portrait: 0.78, land: 0.8 },
  candy: { portrait: 0.78, land: 0.755 },
  night: { portrait: 0.835, land: 0.85 },
} as const

export const isLand = (w: number, h: number) => w >= h

/**
 * The pictures a level shows on its first frame (for this orientation), so the game can decode them
 * before it switches to the level: the painting, or the start of the rising sky.
 */
export function levelArt(scene: string, w: number, h: number): string[] {
  if (scene === 'snow' || scene === 'candy' || scene === 'night') return [PAINTING[scene][isLand(w, h) ? 'land' : 'portrait']]
  if (scene === 'sky') return ['steer-sky-bottom', 'steer-canopy', 'branch-side-left-short', 'branch-side-right-short', 'banana-single', 'cloud-puff-1', 'cloud-puff-2'].map(v4Art)
  return []
}

export function mountPainting(host: HTMLElement, scene: Painting): HTMLElement {
  const el = document.createElement('div')
  el.className = 'mk4-painting'
  el.dataset.scene = scene
  el.style.setProperty('--p', `url("${PAINTING[scene].portrait}")`)
  el.style.setProperty('--l', `url("${PAINTING[scene].land}")`)
  host.prepend(el)
  return el
}

/** Screen y of the seat line for a painting drawn with cover + centre on a w x h box. */
export function seatY(scene: Painting, w: number, h: number): number {
  const land = isLand(w, h)
  const [iw, ih] = land ? [1280, 720] : [720, 1280]
  const s = Math.max(w / iw, h / ih)
  const top = (h - ih * s) / 2
  return top + SEAT[scene][land ? 'land' : 'portrait'] * ih * s
}

/** The monkey's width on the sitting levels: the same rule as today's --rig-w. */
export function rigWidth(w: number, h: number): number {
  return w > h ? Math.min(220, Math.max(84, h * 0.24)) : Math.min(220, Math.max(96, Math.min(w, h) * 0.28))
}

export function safeInsets(): { t: number; r: number; b: number; l: number } {
  const style = getComputedStyle(document.documentElement)
  const read = (name: string) => parseFloat(style.getPropertyValue(name)) || 0
  return { t: read('--safe-t'), r: read('--safe-r'), b: read('--safe-b'), l: read('--safe-l') }
}

/** The monkey box (body box of the rig) placed on the seat line at the left. */
export function seatBox(scene: Painting, w: number, h: number) {
  const width = rigWidth(w, h)
  const height = width * (MONKEY_BOX.h / MONKEY_BOX.w)
  const left = Math.max(12 + safeInsets().l, w * 0.04)
  const top = seatY(scene, w, h) - height * SEAT_LINE
  return { left, top, width, height }
}

/** Where his raised hand is (for the banana he munches), in host px. */
export function handPoint(box: { left: number; top: number; width: number; height: number }) {
  return {
    x: box.left + ((HOLD_FIST[0] - MONKEY_BOX.x) / MONKEY_BOX.w) * box.width * 0.82,
    y: box.top + ((HOLD_FIST[1] - MONKEY_BOX.y) / MONKEY_BOX.h) * box.height,
  }
}

export function mountMonkey(root: HTMLElement, rig: Rig): HTMLElement {
  const el = document.createElement('div')
  el.className = 'mk4-monkey'
  rig.el.style.width = '100%'
  el.append(rig.el)
  root.append(el)
  return el
}

export function placeBox(el: HTMLElement, box: { left: number; top: number; width: number }) {
  el.style.left = `${box.left.toFixed(1)}px`
  el.style.top = `${box.top.toFixed(1)}px`
  el.style.width = `${box.width.toFixed(1)}px`
}

let clipSeq = 0
/** Today's glossy balloon (balloonSvg) as a sized element; `size` is the body width in px. */
export function balloonEl(color: BalloonColor, shape: BalloonShape, size: number, className = 'mk4-balloon'): HTMLElement {
  const el = document.createElement('div')
  el.className = className
  el.dataset.color = color
  el.dataset.shape = shape
  el.style.color = COLOR_HEX[color]
  el.innerHTML = balloonSvg(shape, { clip: `mk4c${clipSeq++}` })
  sizeBalloon(el, shape, size)
  return el
}

/** Body width -> element box (the svg viewBox includes the knot and string under the body). */
export function sizeBalloon(el: HTMLElement, shape: BalloonShape, size: number) {
  const [vw, vh, bodyW] = shape === 'circle' ? [100, 156, 88] : [80, 118, 66]
  const w = (size * vw) / bodyW
  el.style.width = `${w.toFixed(1)}px`
  el.style.height = `${((w * vh) / vw).toFixed(1)}px`
}

/** The body centre of a balloon element, as a share of its box (the string hangs below). */
export function bodyCentre(shape: BalloonShape): [number, number] {
  return shape === 'circle' ? [0.5, 64 / 156] : [0.5, 36 / 118]
}

/** Timers and frames that all stop with the level. */
export class Clock {
  private timers = new Set<number>()
  private rafs = new Set<number>()
  dead = false
  later(ms: number, fn: () => void): number {
    const id = window.setTimeout(() => {
      this.timers.delete(id)
      if (!this.dead) fn()
    }, ms)
    this.timers.add(id)
    return id
  }
  cancel(id: number) {
    window.clearTimeout(id)
    this.timers.delete(id)
  }
  frames(ms: number, step: (t: number) => void, done?: () => void) {
    const start = performance.now()
    const tick = (now: number) => {
      if (this.dead) return
      const t = Math.min(1, (now - start) / Math.max(1, ms))
      step(t)
      if (t < 1) this.rafs.add(requestAnimationFrame(tick))
      else done?.()
    }
    this.rafs.add(requestAnimationFrame(tick))
  }
  loop(step: (dt: number, now: number) => boolean | void) {
    let last = performance.now()
    const tick = (now: number) => {
      if (this.dead) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (step(dt, now) === false) return
      this.rafs.add(requestAnimationFrame(tick))
    }
    this.rafs.add(requestAnimationFrame(tick))
  }
  stop() {
    this.dead = true
    for (const id of this.timers) window.clearTimeout(id)
    for (const id of this.rafs) cancelAnimationFrame(id)
    this.timers.clear()
    this.rafs.clear()
  }
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * After 4 s with no touch, `wiggle` runs (the target nudges toward its goal and back), then again every
 * 4 s. Any touch restarts the wait.
 */
export class Idle {
  private timer = 0
  private readonly clock: Clock
  private readonly wiggle: () => void
  private armed = false
  constructor(clock: Clock, wiggle: () => void) {
    this.clock = clock
    this.wiggle = wiggle
  }
  arm() {
    this.armed = true
    this.reset()
  }
  disarm() {
    this.armed = false
    this.clock.cancel(this.timer)
  }
  reset() {
    this.clock.cancel(this.timer)
    if (!this.armed) return
    this.timer = this.clock.later(4000, () => {
      this.wiggle()
      this.reset()
    })
  }
}

/** Nudge an element toward (dx, dy) and back: the idle hint (no hand pointer). */
export function nudge(el: HTMLElement, dx: number, dy: number, base = '') {
  el.animate(
    [
      { transform: `${base} translate(0px, 0px)` },
      { transform: `${base} translate(${dx * 0.5}px, ${dy * 0.5}px) rotate(${dx > 0 ? 6 : -6}deg)`, offset: 0.35 },
      { transform: `${base} translate(${dx * 0.2}px, ${dy * 0.2}px) rotate(${dx > 0 ? -3 : 3}deg)`, offset: 0.7 },
      { transform: `${base} translate(0px, 0px)` },
    ],
    { duration: 900, easing: 'ease-in-out' },
  )
}

/** A shake "no" (wrong twin, the pattern bounce). */
export function shake(el: HTMLElement, base = '') {
  el.animate(
    [
      { transform: `${base} translateX(0px)` },
      { transform: `${base} translateX(-7px)` },
      { transform: `${base} translateX(6px)` },
      { transform: `${base} translateX(-4px)` },
      { transform: `${base} translateX(0px)` },
    ],
    { duration: 480, easing: 'ease-out' },
  )
}

/**
 * The banana flies to his raised hand; the game's sprite is hidden there and the rig's own `munch`
 * banana takes over (rive/README.md), then `clap`.
 */
export function bananaToHand(ctx: V4Context, clock: Clock, from: { x: number; y: number }, hand: { x: number; y: number }, size: number, then?: () => void) {
  const banana = document.createElement('img')
  banana.className = 'mk4-banana-fly'
  banana.alt = ''
  banana.src = v4Art('banana-single-upright')
  const w = size
  const h = (w * 784) / 456
  banana.style.width = `${w}px`
  banana.style.height = `${h}px`
  ctx.root.append(banana)
  const place = (x: number, y: number, s: number, r: number) => {
    banana.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px) scale(${s.toFixed(3)}) rotate(${r.toFixed(1)}deg)`
  }
  place(from.x, from.y, 1, 0)
  clock.frames(
    ctx.api.reducedMotion() ? 300 : 700,
    (t) => {
      const e = ease(t)
      const arc = Math.sin(Math.PI * t) * 60
      place(lerp(from.x, hand.x, e), lerp(from.y, hand.y, e) - arc, lerp(1, 0.75, e), -30 * e)
    },
    () => {
      banana.remove()
      ctx.rig.fire('munch')
      ctx.api.play('happy')
      clock.later(2700, () => {
        ctx.rig.fire('clap')
        ctx.api.play('cheer')
        then?.()
      })
    },
  )
}

/** Confetti-like burst at a point in host px (the shared particles take client px). */
export function burstAt(ctx: V4Context, x: number, y: number, color: string, count = 18) {
  const host = ctx.root.getBoundingClientRect()
  ctx.api.particles.burst(host.left + x, host.top + y, color, count, false)
}
