/**
 * Hippo "Toy Slide" v3 (games/hippo-blockout/DESIGN.md §13, SPEC §7.7). Drag each clay brick off the
 * baseplate tray through a rim door of its colour (colour alone, no symbols; twin doors: either one); it
 * slides into the opening, vanishes and poofs. Grey bricks never leave; when the last coloured brick is
 * out they poof away together. Rive: first tray in → greet · toy leaves → happy · wrong door / tap
 * Hippo → tap · tray empty → greet.
 */
import { createRig, type Rig } from '../../fx/rive.ts'
import { iconHand } from '../../ui/icons.ts'
import { mountLayeredScene, type LayeredScene } from '../../ui/layeredScene.ts'
import { warmImages } from '../../ui/preload.ts'
import type { GameApi, RunningGame } from '../types.ts'
import { HIPPO_ART, TRAY_ART, layoutFor, type Insets, type Layout } from './layout.ts'
import {
  COLOUR_NAME,
  DIRS,
  Hinter,
  LEVELS,
  TRAY_COUNT,
  apply,
  cleared,
  isGrey,
  run,
  size,
  startPos,
  type Level,
  type Move,
  type Pos,
  type Run,
  type Side,
} from './logic.ts'

// The WebP copies (the PNGs are the masters): about 0.6 MB instead of about 13 MB.
const ART = import.meta.glob(
  '../../../art/v1/games/hippo/{toys/*.webp,doors/*.webp,rock.webp,fx/poof.webp,fx/waterline.webp,fx/ripples.webp,tray/bank/assembled_*.webp,sticker/rubber-duck.webp}',
  { eager: true, query: '?url', import: 'default' },
) as Record<string, string>

function art(rel: string): string {
  const key = Object.keys(ART).find((path) => path.endsWith(`/games/hippo/${rel}`))
  if (!key) throw new Error(`Missing hippo art ${rel}`)
  return ART[key]!
}

const toyArt = (colour: string, shape: string) => art(`toys/toy_${COLOUR_NAME[colour as 'R']}_${shape}.webp`)
const trayArt = (level: Level) => art(`tray/bank/assembled_${level.w}x${level.h}.webp`)
const doorArt = (d: Level['doors'][number]) => art(`doors/door_${COLOUR_NAME[d.colour]}_${d.length}_${d.side.toLowerCase()}.webp`)

/**
 * Ahead of the game (from the zoo, while it is idle): the art the first tray shows (tray, toys, doors,
 * rocks) and Hippo's water overlay, decoded, so the game opens complete.
 */
export function warmHippo(progress: { hippoTray: number }): Promise<void> {
  const level = LEVELS[Math.min(TRAY_COUNT, Math.max(1, progress.hippoTray)) - 1]!
  const srcs = [trayArt(level), ...level.toys.map((t) => toyArt(t.colour, t.shape)), ...level.doors.map(doorArt), art('fx/waterline.webp'), art('fx/ripples.webp')]
  if (level.rocks.length) srcs.push(art('rock.webp'))
  return warmImages(srcs)
}

/** Door sprites (doors/doors.json v4): overhang on the rim each side, pride past the outer edge. */
const DOOR = { overhang: 56, pride: 44 } as const
/** Waterline strip (fx/waterline.json): 2048x512, the water's top edge at y 160; drawn 1.15x Hippo's width. */
const WATERLINE = { w: 2048, h: 512, lip: 160, scale: 1.15 } as const

const HINT_MS = 5000
const DEMO_MS = 12000
/** After a drag settles (the settle animation is 200 ms). */
const HINT_DELAY_MS = 220
const TOY_INSET = 0.06

interface ToyView {
  el: HTMLButtonElement
  img: HTMLImageElement
}
interface DoorView {
  el: HTMLImageElement
}
interface TrayView {
  level: Level
  el: HTMLElement
  floor: HTMLElement
  toys: ToyView[]
  doors: DoorView[]
  rocks: HTMLImageElement[]
}
interface Drag {
  pointer: number
  toy: number
  ox: number
  oy: number
  axis: 'x' | 'y' | null
  neg: Run
  pos: Run
  along: number
  shown: number
  bonked: boolean
  bumped: boolean
  lastCell: number
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function readInsets(host: HTMLElement): Insets {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;padding:var(--safe-t) var(--safe-r) var(--safe-b) var(--safe-l)'
  host.append(probe)
  const style = getComputedStyle(probe)
  const insets = {
    t: parseFloat(style.paddingTop) || 0,
    r: parseFloat(style.paddingRight) || 0,
    b: parseFloat(style.paddingBottom) || 0,
    l: parseFloat(style.paddingLeft) || 0,
  }
  probe.remove()
  return insets
}

export function createHippoGame(api: GameApi): RunningGame {
  let index = Math.min(TRAY_COUNT, Math.max(1, api.hippoTray())) - 1
  let level: Level = LEVELS[index]!
  let pos: Pos = startPos(level)
  let root: HTMLElement | null = null
  let scene: LayeredScene | null = null
  let rig: Rig | null = null
  let hippoWrap: HTMLElement | null = null
  let waterline: HTMLImageElement | null = null
  let ripples: HTMLElement | null = null
  let trayLayer: HTMLElement | null = null
  let fxLayer: HTMLElement | null = null
  let tray: TrayView | null = null
  let lay: Layout | null = null
  let drag: Drag | null = null
  let hinter: Hinter | null = null
  /** Toys still sliding out (the tray is done once the last poof has played). */
  let leaving = 0
  let gone = 0
  let moveCount = 0
  let accepting = false
  let dead = false
  let observer: ResizeObserver | null = null
  const timers = new Set<number>()
  const rafs = new Set<number>()
  let idleTimer = 0
  let hintTimer = 0
  let demoTimer = 0
  let nextHint: Move | null = null
  let lastOops = 0
  let firstTray = true

  const later = (ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id)
      if (!dead) fn()
    }, ms)
    timers.add(id)
    return id
  }
  const frames = (ms: number, step: (t: number) => void, done?: () => void) => {
    const start = performance.now()
    const tick = (now: number) => {
      if (dead) return
      const t = Math.min(1, (now - start) / Math.max(1, ms))
      step(t)
      if (t < 1) {
        const id = requestAnimationFrame(tick)
        rafs.add(id)
      } else done?.()
    }
    const id = requestAnimationFrame(tick)
    rafs.add(id)
  }
  const reduced = () => api.reducedMotion()

  // ---------- layout ----------

  const computeLayout = (forLevel: Level): Layout | null => {
    if (!root || !scene) return null
    scene.layout()
    const geo = scene.geometry()
    const width = root.clientWidth || geo.width
    const height = root.clientHeight || geo.height
    return layoutFor(width, height, forLevel, { midTop: geo.midTop, stripScale: geo.stripScale }, readInsets(root))
  }

  const placeHippo = (l: Layout) => {
    if (!hippoWrap || !rig || !ripples || !waterline) return
    const { hippo } = l
    const [bx, by, bx2] = HIPPO_ART.box
    rig.el.style.width = `${(((bx2 - bx) / HIPPO_ART.w) * hippo.w).toFixed(1)}px`
    rig.el.style.left = `${(hippo.x + (bx / HIPPO_ART.w) * hippo.w).toFixed(1)}px`
    rig.el.style.top = `${(hippo.y + (by / HIPPO_ART.h) * hippo.h).toFixed(1)}px`
    // The painted water lip: its top edge (y 160 of 512) on her waterline, centred on her.
    const ww = hippo.w * WATERLINE.scale
    const wh = (ww * WATERLINE.h) / WATERLINE.w
    waterline.style.width = `${ww.toFixed(1)}px`
    waterline.style.height = `${wh.toFixed(1)}px`
    waterline.style.left = `${(hippo.cx - ww / 2).toFixed(1)}px`
    waterline.style.top = `${(hippo.waterline - (WATERLINE.lip / WATERLINE.h) * wh).toFixed(1)}px`
    // Ripples: a flat ellipse (0.74 x her width, 0.2 as tall) centred on her at the waterline.
    const rw = hippo.w * 0.74
    ripples.style.width = `${rw.toFixed(1)}px`
    ripples.style.height = `${(rw * 0.2).toFixed(1)}px`
    ripples.style.left = `${(hippo.cx - rw / 2).toFixed(1)}px`
    ripples.style.top = `${(hippo.waterline - rw * 0.1).toFixed(1)}px`
    root?.style.setProperty('--hp-waterline', `${hippo.waterline}px`)
  }

  /**
   * A door sprite in floor coordinates (doors/doors.json v4): snapped to its cell span on that side,
   * the inner edge flush with the floor, the overhang on neighbouring rim wood, the pride past the rim.
   */
  const doorRect = (l: Layout, lv: Level, d: Level['doors'][number]) => {
    const c = l.cell
    const k = c / TRAY_ART.cell
    const along = d.length * c + 2 * DOOR.overhang * k
    const thick = (TRAY_ART.rim[d.side.toLowerCase() as 'n'] + DOOR.pride) * k
    const at = d.start * c - DOOR.overhang * k
    if (d.side === 'N') return { x: at, y: -thick, w: along, h: thick }
    if (d.side === 'S') return { x: at, y: lv.h * c, w: along, h: thick }
    if (d.side === 'W') return { x: -thick, y: at, w: thick, h: along }
    return { x: lv.w * c, y: at, w: thick, h: along }
  }

  const placeToy = (view: ToyView, i: number, l: Layout, at: [number, number], lv: Level = level) => {
    const toy = lv.toys[i]!
    const [sw, sh] = size(toy.shape)
    const inset = l.cell * TOY_INSET
    view.el.style.left = `${(at[0] * l.cell + inset).toFixed(1)}px`
    view.el.style.top = `${(at[1] * l.cell + inset).toFixed(1)}px`
    view.el.style.width = `${(sw * l.cell - 2 * inset).toFixed(1)}px`
    view.el.style.height = `${(sh * l.cell - 2 * inset).toFixed(1)}px`
  }

  const placeTray = (view: TrayView, l: Layout) => {
    const { tray: rect, cell } = l
    view.el.style.left = `${rect.x.toFixed(1)}px`
    view.el.style.top = `${rect.y.toFixed(1)}px`
    view.el.style.width = `${rect.w.toFixed(1)}px`
    view.el.style.height = `${rect.h.toFixed(1)}px`
    const k = cell / TRAY_ART.cell
    view.floor.style.left = `${((TRAY_ART.pad + TRAY_ART.rim.w) * k).toFixed(1)}px`
    view.floor.style.top = `${((TRAY_ART.pad + TRAY_ART.rim.n) * k).toFixed(1)}px`
    view.floor.style.width = `${view.level.w * cell}px`
    view.floor.style.height = `${view.level.h * cell}px`
    view.doors.forEach((door, i) => {
      const r = doorRect(l, view.level, view.level.doors[i]!)
      door.el.style.left = `${r.x.toFixed(1)}px`
      door.el.style.top = `${r.y.toFixed(1)}px`
      door.el.style.width = `${r.w.toFixed(1)}px`
      door.el.style.height = `${r.h.toFixed(1)}px`
    })
    view.rocks.forEach((rock, i) => {
      const [rx, ry] = view.level.rocks[i]!
      const inset = cell * 0.1
      rock.style.left = `${rx * cell + inset}px`
      rock.style.top = `${ry * cell + inset}px`
      rock.style.width = rock.style.height = `${cell - 2 * inset}px`
    })
    if (view === tray) view.toys.forEach((toy, i) => pos[i] && placeToy(toy, i, l, pos[i]!))
    else view.toys.forEach((toy, i) => placeToy(toy, i, l, [view.level.toys[i]!.x, view.level.toys[i]!.y], view.level))
  }

  const relayout = () => {
    if (!root || !tray) return
    const l = computeLayout(tray.level)
    if (!l) return
    lay = l
    root.dataset.orientation = l.portrait ? 'portrait' : 'landscape'
    root.style.setProperty('--hp-cell', `${l.cell}px`)
    placeHippo(l)
    placeTray(tray, l)
  }

  // ---------- building ----------

  const buildTray = (lv: Level): TrayView => {
    const el = document.createElement('div')
    el.className = 'hp-tray'
    el.dataset.tray = String(lv.level)
    const img = document.createElement('img')
    img.className = 'hp-tray-img'
    img.alt = ''
    img.draggable = false
    img.src = trayArt(lv)
    const floor = document.createElement('div')
    floor.className = 'hp-floor'
    const doors = lv.doors.map((d) => {
      const door = document.createElement('img')
      door.className = 'hp-door'
      door.alt = `${COLOUR_NAME[d.colour]} door`
      door.draggable = false
      door.dataset.side = d.side
      door.dataset.colour = d.colour
      door.src = doorArt(d)
      return { el: door }
    })
    const rocks = lv.rocks.map(() => {
      const rock = document.createElement('img')
      rock.className = 'hp-rock'
      rock.alt = 'rock'
      rock.draggable = false
      rock.src = art('rock.webp')
      return rock
    })
    const toys = lv.toys.map((toy, i) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'hp-toy'
      button.dataset.i = String(i)
      button.dataset.colour = toy.colour
      button.dataset.shape = toy.shape
      button.setAttribute('aria-label', `${COLOUR_NAME[toy.colour]} toy`)
      const pic = document.createElement('img')
      pic.alt = ''
      pic.draggable = false
      pic.src = toyArt(toy.colour, toy.shape)
      button.append(pic)
      return { el: button, img: pic }
    })
    // Doors sit on the rim in floor coordinates, under the toys (they never cover a cell).
    floor.append(...doors.map((d) => d.el), ...rocks, ...toys.map((t) => t.el))
    el.append(img, floor)
    return { level: lv, el, floor, toys, doors, rocks }
  }

  const preload = (lv: Level | undefined) => {
    if (!lv) return
    for (const src of [trayArt(lv), ...lv.toys.map((t) => toyArt(t.colour, t.shape)), ...lv.doors.map(doorArt)]) {
      const image = new Image()
      image.src = src
    }
  }

  // ---------- hints ----------

  const clearHint = () => {
    window.clearTimeout(idleTimer)
    window.clearTimeout(demoTimer)
    timers.delete(idleTimer)
    timers.delete(demoTimer)
    root?.querySelectorAll('.hp-toy.hint').forEach((el) => el.classList.remove('hint'))
    root?.querySelector('.hp-ghost')?.remove()
  }

  /**
   * Off the stored line the hint is a search (up to ~80 ms on this Mac for L9, more on a phone), so it runs
   * just after the brick has settled, never while it is moving.
   */
  const refreshHint = () => {
    nextHint = null
    if (root) root.dataset.hint = ''
    window.clearTimeout(hintTimer)
    timers.delete(hintTimer)
    hintTimer = later(HINT_DELAY_MS, () => {
      nextHint = accepting && !cleared(level, pos) && hinter && !drag ? (hinter.next(pos)?.move ?? null) : null
      if (root) root.dataset.hint = nextHint ? `${nextHint.toy},${nextHint.dir},${nextHint.cells}` : ''
    })
  }

  const armIdle = () => {
    clearHint()
    if (!accepting || cleared(level, pos)) return
    idleTimer = later(HINT_MS, () => {
      if (!nextHint || !tray || drag) return
      tray.toys[nextHint.toy]?.el.classList.add('hint')
      api.speak('hippoHint')
    })
    demoTimer = later(DEMO_MS, () => {
      if (!nextHint || drag) return
      demo(nextHint)
    })
  }

  /** The ghost hand drags a see-through copy of the toy along the hint once. */
  const demo = (move: Move) => {
    if (!tray || !lay || !root || !fxLayer) return
    const view = tray.toys[move.toy]
    const at = pos[move.toy]
    if (!view || !at) return
    const r = run(level, pos, move.toy, move.dir)
    const cells = move.cells < 0 ? r.cells + 1 : move.cells
    const [dx, dy] = DIRS[move.dir]
    const box = view.el.getBoundingClientRect()
    const host = root.getBoundingClientRect()
    const ghost = document.createElement('div')
    ghost.className = 'hp-ghost'
    const copy = document.createElement('img')
    copy.src = view.img.src
    copy.alt = ''
    copy.className = 'hp-ghost-toy'
    copy.style.width = `${box.width}px`
    copy.style.height = `${box.height}px`
    const hand = document.createElement('span')
    hand.className = 'hp-ghost-hand'
    hand.innerHTML = iconHand
    ghost.append(copy, hand)
    ghost.style.left = `${box.left - host.left}px`
    ghost.style.top = `${box.top - host.top}px`
    fxLayer.append(ghost)
    const dist = cells * lay.cell
    frames(
      reduced() ? 600 : 1500,
      (t) => {
        const fadeIn = Math.min(1, t / 0.15)
        const fadeOut = t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1
        const go = ease(Math.min(1, Math.max(0, (t - 0.15) / 0.65)))
        ghost.style.opacity = String(fadeIn * fadeOut)
        ghost.style.transform = `translate(${(dx * dist * go).toFixed(1)}px, ${(dy * dist * go).toFixed(1)}px)`
      },
      () => ghost.remove(),
    )
  }

  // ---------- feedback ----------

  /** While a brick is dragged, its own door(s) pulse with a soft glow in their colour. */
  const setDoorPulse = (toyIndex: number | null) => {
    if (!tray) return
    const colour = toyIndex === null ? null : level.toys[toyIndex]!.colour
    tray.doors.forEach((door, d) => door.el.classList.toggle('pulse', colour !== null && level.doors[d]!.colour === colour))
  }

  const flash = (el: Element, cls: string, ms: number) => {
    el.classList.remove(cls)
    void (el as HTMLElement).offsetWidth
    el.classList.add(cls)
    later(ms, () => el.classList.remove(cls))
  }

  const bonk = (toyIndex: number, doors: number[]) => {
    if (!tray) return
    const toy = level.toys[toyIndex]!
    api.play('boop')
    rig?.fire('tap')
    for (const d of doors) {
      const door = tray.doors[d]
      if (door) flash(door.el, 'wobble', 520)
    }
    tray.doors.forEach((door, d) => {
      if (level.doors[d]!.colour === toy.colour) flash(door.el, 'glow', 1500)
    })
    const now = performance.now()
    if (now - lastOops > 2500) {
      lastOops = now
      const name = COLOUR_NAME[toy.colour]
      const own = doors.every((d) => level.doors[d]!.colour === toy.colour)
      const [sw, sh] = size(toy.shape)
      const long = Math.max(sw, sh) === 3 && !level.doors.some((d) => d.colour === toy.colour && d.length === 3)
      if (isGrey(toy)) api.say('Grey stays in the tray!')
      else if (own && long) api.say('Too small! Slide it the long way!')
      else api.say(own ? `Too small! Find the big ${name} door!` : `Oops! Find the ${name} door!`)
    }
  }

  const bubbles = () => {
    if (!fxLayer || !lay || reduced()) return
    const { hippo } = lay
    for (let k = 0; k < 16; k++) {
      const b = document.createElement('span')
      b.className = 'hp-bubble'
      const r = 6 + (k % 4) * 3
      b.style.width = b.style.height = `${r * 2}px`
      b.style.left = `${hippo.cx - hippo.w * 0.36 + hippo.w * 0.72 * (((k * 37) % 16) / 16)}px`
      b.style.top = `${hippo.waterline}px`
      b.style.setProperty('--rise', `${-(110 + (k % 5) * 30)}px`)
      b.style.animationDelay = `${k * 80}ms`
      b.style.animationDuration = `${1600 + (k % 4) * 200}ms`
      fxLayer.append(b)
      later(3200, () => b.remove())
    }
  }

  /** The clay poof (fx/poof.webp, 4 frames) where a toy went out. */
  const poof = (x: number, y: number) => {
    if (!fxLayer || !lay) return
    const p = document.createElement('span')
    p.className = 'hp-poof'
    p.style.backgroundImage = `url("${art('fx/poof.webp')}")`
    const size = lay.cell * 1.5
    p.style.width = p.style.height = `${size.toFixed(1)}px`
    p.style.left = `${(x - size / 2).toFixed(1)}px`
    p.style.top = `${(y - size / 2).toFixed(1)}px`
    fxLayer.append(p)
    later(reduced() ? 260 : 420, () => p.remove())
  }

  // ---------- leaving ----------

  /**
   * The toy slides on through its door into the dark opening, is clipped there (it never goes over
   * the frame or the grass), vanishes, and the door poofs. No pond: DESIGN.md v2.
   */
  const leave = (toyIndex: number, dir: Side, shownCells: number) => {
    if (!tray || !lay || !root || !fxLayer) return
    const view = tray.toys[toyIndex]!
    const toy = level.toys[toyIndex]!
    const start = pos[toyIndex]!
    pos = apply(level, pos, { toy: toyIndex, dir, cells: -1 })
    moveCount++
    root.dataset.moves = String(moveCount)
    leaving++
    // The last coloured toy is on its way out: the grey ones stay put until they poof.
    if (cleared(level, pos)) accepting = false
    refreshHint()
    armIdle()
    const l = lay
    const lv = level
    const [dx, dy] = DIRS[dir]
    const [sw, sh] = size(toy.shape)
    view.el.classList.remove('lift', 'hint')
    view.el.classList.add('leaving')
    view.el.disabled = true
    setDoorPulse(null)
    api.play('tap')
    // Where the toy stops being visible: a little way into the opening (half the rim), floor coordinates.
    const rim = TRAY_ART.rim[dir.toLowerCase() as 'n'] * (l.cell / TRAY_ART.cell)
    const sill = rim * 0.5
    const inset = l.cell * TOY_INSET
    const boxW = sw * l.cell - 2 * inset
    const boxH = sh * l.cell - 2 * inset
    // The toy's box at rest (floor coordinates), before the slide offset.
    const left = start[0] * l.cell + inset
    const top = start[1] * l.cell + inset
    const limit = dir === 'N' ? -sill : dir === 'S' ? lv.h * l.cell + sill : dir === 'W' ? -sill : lv.w * l.cell + sill
    // Slide until the whole toy is past the limit.
    const travelCells = (dir === 'N' ? top + boxH - limit : dir === 'S' ? limit - top : dir === 'W' ? left + boxW - limit : limit - left) / l.cell
    const from = shownCells
    const to = Math.max(from + 0.2, travelCells)
    const clip = (offset: number) => {
      // How much of the toy (its own px) lies past the limit, measured from its leading side.
      const shift = offset * l.cell
      if (dir === 'S') return `inset(0 0 ${Math.max(0, top + shift + boxH - limit).toFixed(1)}px 0)`
      if (dir === 'N') return `inset(${Math.max(0, limit - (top - shift)).toFixed(1)}px 0 0 0)`
      if (dir === 'E') return `inset(0 ${Math.max(0, left + shift + boxW - limit).toFixed(1)}px 0 0)`
      return `inset(0 0 0 ${Math.max(0, limit - (left - shift)).toFixed(1)}px)`
    }
    frames(
      reduced() ? 160 : 300,
      (t) => {
        const along = from + (to - from) * t * t
        view.el.style.transform = `translate(${(dx * along * l.cell).toFixed(1)}px, ${(dy * along * l.cell).toFixed(1)}px)`
        view.el.style.clipPath = clip(along)
      },
      () => {
        view.el.remove()
        // Poof at the middle of the door the toy went through.
        if (root && tray) {
          const host = root.getBoundingClientRect()
          const floor = tray.floor.getBoundingClientRect()
          const cx = floor.left - host.left + (dir === 'W' ? -sill : dir === 'E' ? lv.w * l.cell + sill : left + boxW / 2)
          const cy = floor.top - host.top + (dir === 'N' ? -sill : dir === 'S' ? lv.h * l.cell + sill : top + boxH / 2)
          poof(cx, cy)
        }
        api.play('pop')
        api.play('happy')
        rig?.fire('happy')
        leaving--
        gone++
        if (root) root.dataset.out = String(gone)
        if (cleared(level, pos) && leaving === 0) vanishGreys(trayDone)
      },
    )
  }

  /**
   * DESIGN.md §13.4: once every coloured toy is out, the grey toys poof together (fx/poof) and fade,
   * with a short wait each side (mockup/mock.html vanishGreys()), then the tray is done.
   */
  const vanishGreys = (then: () => void) => {
    const greys = tray ? tray.toys.flatMap((view, i) => (pos[i] && isGrey(level.toys[i]!) ? [{ view, i }] : [])) : []
    if (!greys.length || !tray || !root) {
      later(reduced() ? 200 : 420, then)
      return
    }
    later(reduced() ? 120 : 300, () => {
      if (!root || !tray) return
      const host = root.getBoundingClientRect()
      for (const { view } of greys) {
        const r = view.el.getBoundingClientRect()
        poof(r.left - host.left + r.width / 2, r.top - host.top + r.height / 2)
        view.el.classList.remove('hint', 'lift')
        view.el.classList.add('vanish')
        view.el.disabled = true
      }
      api.play('pop')
      frames(
        reduced() ? 160 : 400,
        (t) => {
          const e = t * t
          for (const { view } of greys) {
            view.el.style.opacity = String(1 - e)
            view.el.style.transform = `scale(${(1 + 0.12 * e).toFixed(3)})`
          }
        },
        () => {
          for (const { view, i } of greys) {
            view.el.remove()
            pos = pos.map((p, k) => (k === i ? null : p))
          }
          if (root) root.dataset.greys = 'gone'
          later(reduced() ? 120 : 300, then)
        },
      )
    })
  }

  // ---------- trays ----------

  const trayDone = () => {
    if (!root) return
    accepting = false
    clearHint()
    root.dataset.state = 'clear'
    rig?.fire('greet')
    api.play('cheer')
    bubbles()
    api.speak('hippoClear')
    const finished = level.level
    api.saveHippoTray(finished >= TRAY_COUNT ? 1 : finished + 1)
    later(2600, () => {
      // After the last tray: the rubber-duck sticker (sticker/rubber-duck.webp) on the celebration.
      if (finished >= TRAY_COUNT) api.onWin({ next: false, previewHtml: `<img class="hp-duck" alt="rubber duck sticker" src="${art('sticker/rubber-duck.webp')}">` })
      else nextTray()
    })
  }

  const showTray = (view: TrayView, fromRight: boolean) => {
    if (!trayLayer || !root) return
    const l = computeLayout(view.level)
    if (!l) return
    lay = l
    root.style.setProperty('--hp-cell', `${l.cell}px`)
    placeHippo(l)
    placeTray(view, l)
    trayLayer.append(view.el)
    const width = root.clientWidth
    const old = tray
    tray = view
    level = view.level
    pos = startPos(level)
    hinter = new Hinter(level)
    moveCount = 0
    gone = 0
    leaving = 0
    root.dataset.tray = String(level.level)
    root.dataset.moves = '0'
    root.dataset.out = '0'
    root.dataset.state = 'enter'
    const done = () => {
      old?.el.remove()
      if (dead || !root) return
      root.dataset.state = 'play'
      accepting = true
      refreshHint()
      armIdle()
      preload(LEVELS[level.level])
    }
    // The first tray of a visit is simply there when the screen appears (it shows complete, with no
    // motion after it appears); later trays slide in from the right as part of the game.
    if (!old) {
      done()
      return
    }
    if (reduced()) {
      view.el.style.opacity = '0'
      frames(
        350,
        (t) => {
          view.el.style.opacity = String(t)
          if (old) old.el.style.opacity = String(1 - t)
        },
        done,
      )
      return
    }
    const dist = width
    frames(
      fromRight && old ? 1000 : 900,
      (t) => {
        const e = ease(t)
        view.el.style.transform = `translateX(${(dist * (1 - e)).toFixed(1)}px)`
        if (old) old.el.style.transform = `translateX(${(-dist * e).toFixed(1)}px)`
      },
      () => {
        view.el.style.transform = ''
        done()
      },
    )
  }

  const nextTray = () => {
    index = Math.min(TRAY_COUNT - 1, index + 1)
    showTray(buildTray(LEVELS[index]!), true)
    api.speak('hippoHint')
  }

  // ---------- dragging ----------

  const toyAt = (clientX: number, clientY: number): number => {
    if (!tray) return -1
    let best = -1
    let bestD = Infinity
    tray.toys.forEach((view, i) => {
      if (!pos[i] || !view.el.isConnected) return
      const r = view.el.getBoundingClientRect()
      const m = 8
      if (clientX < r.left - m || clientX > r.right + m || clientY < r.top - m || clientY > r.bottom + m) return
      const d = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2))
      if (d < bestD) {
        bestD = d
        best = i
      }
    })
    return best
  }

  const startSegment = (d: Drag, clientX: number, clientY: number) => {
    d.ox = clientX
    d.oy = clientY
    d.axis = null
    d.along = 0
    d.shown = 0
    d.lastCell = 0
    d.bonked = false
    d.bumped = false
  }

  const showDrag = (d: Drag) => {
    if (!tray || !lay) return
    const view = tray.toys[d.toy]!
    const off = d.shown * lay.cell
    const tx = d.axis === 'x' ? off : 0
    const ty = d.axis === 'y' ? off : 0
    view.el.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(1.06)`
  }

  /** Commit the snapped cell of the current straight part (one drag = one move). */
  const commit = (d: Drag): number => {
    if (!tray || !lay || !d.axis) return 0
    const lo = -d.neg.cells
    const hi = d.pos.cells
    const snapped = Math.max(lo, Math.min(hi, Math.round(d.along)))
    if (snapped !== 0) {
      const dir: Side = d.axis === 'x' ? (snapped > 0 ? 'E' : 'W') : snapped > 0 ? 'S' : 'N'
      pos = apply(level, pos, { toy: d.toy, dir, cells: Math.abs(snapped) })
      moveCount++
      if (root) root.dataset.moves = String(moveCount)
      placeToy(tray.toys[d.toy]!, d.toy, lay, pos[d.toy]!)
    }
    return snapped
  }

  const onDown = (event: PointerEvent) => {
    if (!accepting || drag || !tray) return
    const i = toyAt(event.clientX, event.clientY)
    if (i < 0) return
    event.preventDefault()
    clearHint()
    const d: Drag = {
      pointer: event.pointerId,
      toy: i,
      ox: 0,
      oy: 0,
      axis: null,
      neg: { cells: 0, stop: { kind: 'block' } },
      pos: { cells: 0, stop: { kind: 'block' } },
      along: 0,
      shown: 0,
      bonked: false,
      bumped: false,
      lastCell: 0,
    }
    startSegment(d, event.clientX, event.clientY)
    drag = d
    try {
      root?.setPointerCapture(event.pointerId)
    } catch {
      /* synthetic pointers */
    }
    const view = tray.toys[i]!
    view.el.classList.remove('settle')
    // No ring, circle or highlight on touch (t119u): the brick only lifts a touch and follows the finger.
    view.el.classList.add('lift')
    view.el.style.transform = 'scale(1.06)'
    setDoorPulse(i)
    api.play('tap')
  }

  const onMove = (event: PointerEvent) => {
    const d = drag
    if (!d || event.pointerId !== d.pointer || !lay || !tray) return
    const cell = lay.cell
    const fx = (event.clientX - d.ox) / cell
    const fy = (event.clientY - d.oy) / cell
    if (!d.axis) {
      if (Math.hypot(fx, fy) * cell < 7) return
      d.axis = Math.abs(fx) >= Math.abs(fy) ? 'x' : 'y'
      d.neg = run(level, pos, d.toy, d.axis === 'x' ? 'W' : 'N')
      d.pos = run(level, pos, d.toy, d.axis === 'x' ? 'E' : 'S')
    }
    const along = d.axis === 'x' ? fx : fy
    const perp = d.axis === 'x' ? fy : fx
    // An L-shaped finger path: finish this straight part, then follow the new direction.
    if (Math.abs(perp) > 0.6 && Math.abs(perp) > Math.abs(along - Math.round(along)) + 0.35) {
      commit(d)
      tray.toys[d.toy]!.el.style.transform = 'scale(1.06)'
      startSegment(d, event.clientX, event.clientY)
      return
    }
    const lo = -d.neg.cells
    const hi = d.pos.cells
    d.along = along
    let shown: number
    if (along > hi || along < lo) {
      const sign = along > hi ? 1 : -1
      const edge = sign > 0 ? hi : lo
      const stop = sign > 0 ? d.pos : d.neg
      const over = Math.abs(along - edge)
      if (stop.stop.kind === 'exit') {
        if (over >= 0.5) {
          drag = null
          leave(d.toy, dirOf(d.axis, sign), edge + sign * Math.min(over, 0.6))
          return
        }
        shown = edge + sign * over
      } else {
        const give = stop.stop.kind === 'block' ? 0.08 : 0.16
        shown = edge + sign * give * (1 - Math.exp(-over * 3))
        if (over > 0.22 && stop.stop.kind === 'door' && !d.bonked) {
          d.bonked = true
          bonk(d.toy, stop.stop.doors)
          flash(tray.toys[d.toy]!.img, 'squash', 300)
        } else if (over > 0.22 && stop.stop.kind !== 'door' && !d.bumped) {
          d.bumped = true
          api.play('boop')
          flash(tray.toys[d.toy]!.img, 'squash', 300)
        }
      }
    } else {
      // Snap feel: the toy settles into each cell and moves quickly between them.
      const n = Math.floor(along)
      const f = along - n
      shown = n + f - (Math.sin(2 * Math.PI * f) / (2 * Math.PI)) * 0.7
    }
    d.shown = shown
    const cellNow = Math.round(Math.max(lo, Math.min(hi, shown)))
    if (cellNow !== d.lastCell) {
      d.lastCell = cellNow
      api.play('tap')
    }
    showDrag(d)
  }

  const dirOf = (axis: 'x' | 'y', sign: number): Side => (axis === 'x' ? (sign > 0 ? 'E' : 'W') : sign > 0 ? 'S' : 'N')

  const onUp = (event: PointerEvent) => {
    const d = drag
    if (!d || event.pointerId !== d.pointer || !tray || !lay) return
    drag = null
    const view = tray.toys[d.toy]!
    setDoorPulse(null)
    if (d.axis) {
      const hi = d.pos.cells
      const lo = -d.neg.cells
      // Let go just past an open door: it still goes through.
      if (d.along > hi + 0.25 && d.pos.stop.kind === 'exit') return leave(d.toy, dirOf(d.axis, 1), d.shown)
      if (d.along < lo - 0.25 && d.neg.stop.kind === 'exit') return leave(d.toy, dirOf(d.axis, -1), d.shown)
      const before = d.shown
      const snapped = commit(d)
      // Animate the last little bit into the cell.
      const rest = (before - snapped) * lay.cell
      view.el.style.transform = `translate(${d.axis === 'x' ? rest : 0}px, ${d.axis === 'y' ? rest : 0}px)`
    }
    void view.el.offsetWidth
    view.el.classList.remove('lift')
    view.el.classList.add('settle')
    view.el.style.transform = ''
    later(200, () => view.el.classList.remove('settle'))
    refreshHint()
    armIdle()
  }

  const onAnyDown = () => {
    if (accepting) armIdle()
  }

  return {
    mount(stage) {
      root = document.createElement('div')
      root.className = 'hippo-game'
      root.dataset.state = 'enter'
      scene = mountLayeredScene(stage.closest<HTMLElement>('.play-screen') ?? stage, 'hippo')
      hippoWrap = document.createElement('div')
      hippoWrap.className = 'hp-hippo'
      rig = createRig('hippo', { className: 'hp-rig', label: 'Hippo' })
      rig.el.setAttribute('role', 'button')
      rig.el.setAttribute('aria-label', 'Hippo')
      rig.el.addEventListener('pointerdown', (event) => {
        if (drag) return
        event.stopPropagation()
        rig?.fire('tap')
        api.play('boop')
        api.speak('hippoHint')
        armIdle()
      })
      // She sits in the water: the painted lip and ripples (fx/) lie over her faded lower half.
      waterline = document.createElement('img')
      waterline.className = 'hp-waterline'
      waterline.alt = ''
      waterline.draggable = false
      waterline.src = art('fx/waterline.webp')
      ripples = document.createElement('span')
      ripples.className = 'hp-ripples'
      ripples.style.backgroundImage = `url("${art('fx/ripples.webp')}")`
      hippoWrap.append(rig.el, ripples, waterline)
      trayLayer = document.createElement('div')
      trayLayer.className = 'hp-layer hp-trays'
      fxLayer = document.createElement('div')
      fxLayer.className = 'hp-layer hp-fx'
      root.append(hippoWrap, trayLayer, fxLayer)
      stage.append(root)
      root.addEventListener('pointerdown', onDown)
      root.addEventListener('pointermove', onMove)
      root.addEventListener('pointerup', onUp)
      root.addEventListener('pointercancel', onUp)
      window.addEventListener('pointerdown', onAnyDown)
      showTray(buildTray(level), true)
      if (firstTray) {
        firstTray = false
        void rig.ready.then(() => later(250, () => rig?.fire('greet')))
      }
      observer = new ResizeObserver(() => relayout())
      observer.observe(root)
    },
    unmount() {
      dead = true
      clearHint()
      for (const id of timers) window.clearTimeout(id)
      for (const id of rafs) cancelAnimationFrame(id)
      timers.clear()
      rafs.clear()
      window.removeEventListener('pointerdown', onAnyDown)
      observer?.disconnect()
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
  }
}
