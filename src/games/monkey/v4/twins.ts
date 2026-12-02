/**
 * L3 Find the twins (twins-rope, snow). Six balloons hover still in two columns. Drag a golden rope from
 * a balloon to its twin (same colour and shape): they tie with a knot, hug and float up. A wrong twin:
 * the rope wiggles back and both shake "no". Balloons 72 pt; the rope end snaps within 48 pt.
 */
import { COLOR_HEX } from '../art.ts'
import { Clock, Idle, balloonEl, bodyCentre, burstAt, ease, lerp, mountMonkey, mountPainting, nudge, placeBox, seatBox, shake, v4Art, type V4Context, type V4Level } from './host.ts'
import { ROPE_SNAP, isTwin, makeTwins, snapTo, type Twin } from './rules.ts'

const BALLOON = 72
const ROPE_H = 13

interface Item {
  twin: Twin
  side: 0 | 1
  row: number
  el: HTMLElement
  done: boolean
  x: number
  y: number
}

/** The golden rope: cap, seamless tile, cap (art/v1/games/monkey/v4 rope-*), along a line. */
function makeRope(): HTMLElement {
  const rope = document.createElement('div')
  rope.className = 'mk4-rope'
  const k = ROPE_H / 149
  rope.innerHTML = `<img alt="" src="${v4Art('rope-cap-left')}" style="width:${(110 * k).toFixed(1)}px"><span style="background-image:url('${v4Art('rope-tile')}');background-size:${(210 * k).toFixed(1)}px ${ROPE_H}px"></span><img alt="" src="${v4Art('rope-cap-right')}" style="width:${(119 * k).toFixed(1)}px">`
  return rope
}

function lay(rope: HTMLElement, ax: number, ay: number, bx: number, by: number) {
  const len = Math.max(ROPE_H * 1.6, Math.hypot(bx - ax, by - ay))
  const angle = Math.atan2(by - ay, bx - ax)
  rope.style.width = `${len.toFixed(1)}px`
  rope.style.transform = `translate(${ax.toFixed(1)}px, ${(ay - ROPE_H / 2).toFixed(1)}px) rotate(${angle.toFixed(4)}rad)`
}

export function createTwins(ctx: V4Context): V4Level {
  const { root, rig, api } = ctx
  const clock = new Clock()
  mountPainting(root, 'snow')
  const monkey = mountMonkey(root, rig)
  const layer = document.createElement('div')
  layer.className = 'mk4-layer'
  root.append(layer)
  const set = makeTwins(Math.random)
  const items: Item[] = [
    ...set.left.map((twin, row) => ({ twin, side: 0 as const, row })),
    ...set.right.map((twin, row) => ({ twin, side: 1 as const, row })),
  ].map((item) => {
    const el = balloonEl(item.twin.color, item.twin.shape, BALLOON)
    el.dataset.side = String(item.side)
    el.dataset.row = String(item.row)
    el.style.animationDelay = `${-(item.row * 0.7 + item.side * 0.4)}s`
    layer.append(el)
    return { ...item, el, done: false, x: 0, y: 0 }
  })
  let tied = 0
  let accepting = false
  let w = 0
  let h = 0

  const layout = () => {
    w = root.clientWidth
    h = root.clientHeight
    placeBox(monkey, seatBox('snow', w, h))
    const land = w >= h
    // Portrait: two columns of three. Landscape (short screen): the two groups as two rows of three.
    const cols = [0.33, 0.76]
    const rows = [0.27, 0.42, 0.57]
    for (const item of items) {
      if (item.done) continue
      item.x = land ? w * [0.4, 0.6, 0.8][item.row]! : w * cols[item.side]!
      item.y = land ? h * [0.3, 0.68][item.side]! : h * rows[item.row]!
      const box = item.el.getBoundingClientRect()
      const [cx, cy] = bodyCentre(item.twin.shape)
      item.el.style.left = `${(item.x - box.width * cx).toFixed(1)}px`
      item.el.style.top = `${(item.y - box.height * cy).toFixed(1)}px`
    }
  }
  const observer = new ResizeObserver(layout)
  observer.observe(root)
  layout()

  const open = () => items.filter((item) => !item.done)

  const idle = new Idle(clock, () => {
    // The first untied balloon leans toward its twin and back.
    const a = open().find((item) => item.side === 0)
    const b = a && open().find((item) => item.side === 1 && isTwin(item.twin, a.twin))
    if (!a || !b) return
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
    nudge(a.el, ((b.x - a.x) / d) * 22, ((b.y - a.y) / d) * 22)
  })

  /** The twins tie: a golden knot, they hug in and float up with confetti. */
  const tie = (a: Item, b: Item, rope: HTMLElement) => {
    a.done = b.done = true
    tied++
    api.play('pop', 1.2)
    api.play('happy')
    rig.fire('happy')
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const knot = document.createElement('img')
    knot.className = 'mk4-knot'
    knot.alt = ''
    knot.src = v4Art('rope-knot')
    layer.append(knot)
    burstAt(ctx, mx, my, COLOR_HEX[a.twin.color], 22)
    const startA = { x: a.x, y: a.y }
    const startB = { x: b.x, y: b.y }
    const boxA = a.el.getBoundingClientRect()
    const boxB = b.el.getBoundingClientRect()
    const [cx, cy] = bodyCentre(a.twin.shape)
    clock.frames(
      api.reducedMotion() ? 900 : 1800,
      (t) => {
        const pull = ease(Math.min(1, t / 0.35))
        const up = t > 0.3 ? Math.pow((t - 0.3) / 0.7, 2) * (my + 200) : 0
        const ax = lerp(startA.x, mx - BALLOON * 0.42, pull)
        const bx = lerp(startB.x, mx + BALLOON * 0.42, pull)
        const ay = lerp(startA.y, my, pull) - up
        const by = lerp(startB.y, my, pull) - up
        a.el.style.left = `${(ax - boxA.width * cx).toFixed(1)}px`
        a.el.style.top = `${(ay - boxA.height * cy).toFixed(1)}px`
        b.el.style.left = `${(bx - boxB.width * cx).toFixed(1)}px`
        b.el.style.top = `${(by - boxB.height * cy).toFixed(1)}px`
        // The rope hangs between the two knots, the golden knot in the middle.
        const ka = { x: ax, y: ay + BALLOON * 0.62 }
        const kb = { x: bx, y: by + BALLOON * 0.62 }
        lay(rope, ka.x, ka.y, kb.x, kb.y)
        knot.style.transform = `translate(${((ka.x + kb.x) / 2 - 14).toFixed(1)}px, ${((ka.y + kb.y) / 2 - 16).toFixed(1)}px) scale(${Math.min(1, t * 5).toFixed(2)})`
      },
      () => {
        a.el.remove()
        b.el.remove()
        rope.remove()
        knot.remove()
      },
    )
    if (tied >= items.length / 2) {
      accepting = false
      idle.disarm()
      clock.later(1400, () => {
        rig.fire('clap')
        api.play('cheer')
        api.particles.confetti(api.reducedMotion(), false)
        clock.later(1900, () => ctx.finish(3))
      })
    }
  }

  /** Not the twin: the rope wiggles back to where it started and both balloons shake "no". */
  const wiggleBack = (from: Item, to: Item | null, rope: HTMLElement, ex: number, ey: number) => {
    if (to) {
      api.play('boop')
      rig.fire('tap')
      shake(from.el)
      shake(to.el)
      api.say('Find the same one!')
    }
    const ax = from.x
    const ay = from.y + BALLOON * 0.62
    clock.frames(
      380,
      (t) => {
        const e = ease(t)
        const wob = Math.sin(t * Math.PI * 4) * 8 * (1 - t)
        lay(rope, ax, ay, lerp(ex, ax, e) + wob, lerp(ey, ay, e))
        rope.style.opacity = String(1 - t * 0.6)
      },
      () => rope.remove(),
    )
  }

  // ---------- dragging ----------

  let drag: { item: Item; rope: HTMLElement; pointer: number } | null = null
  const local = (event: PointerEvent) => {
    const box = root.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const onDown = (event: PointerEvent) => {
    idle.reset()
    if (!accepting || drag) return
    const at = local(event)
    // Touch anywhere on the balloon body (72 pt) or within the snap reach of its centre.
    const index = snapTo(
      items.map((item) => (item.done ? null : item)),
      at.x,
      at.y,
      Math.max(ROPE_SNAP, BALLOON * 0.6),
    )
    if (index < 0) return
    event.preventDefault()
    const item = items[index]!
    const rope = makeRope()
    layer.append(rope)
    lay(rope, item.x, item.y + BALLOON * 0.62, at.x, at.y)
    drag = { item, rope, pointer: event.pointerId }
    item.el.classList.add('held')
    api.play('tap')
    try {
      root.setPointerCapture(event.pointerId)
    } catch {
      /* synthetic pointers */
    }
  }
  const onMove = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointer) return
    const at = local(event)
    lay(drag.rope, drag.item.x, drag.item.y + BALLOON * 0.62, at.x, at.y)
  }
  const onUp = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointer) return
    const { item, rope } = drag
    drag = null
    item.el.classList.remove('held')
    const at = local(event)
    const index = snapTo(
      items.map((other) => (other.done || other === item ? null : other)),
      at.x,
      at.y,
    )
    const other = index >= 0 ? items[index]! : null
    if (other && isTwin(other.twin, item.twin)) {
      lay(rope, item.x, item.y + BALLOON * 0.62, other.x, other.y + BALLOON * 0.62)
      tie(item, other, rope)
    } else wiggleBack(item, other, rope, at.x, at.y)
    idle.reset()
  }
  root.addEventListener('pointerdown', onDown)
  root.addEventListener('pointermove', onMove)
  root.addEventListener('pointerup', onUp)
  root.addEventListener('pointercancel', onUp)

  // ---------- start ----------

  rig.setFlying(false)
  rig.setHold(false)
  api.say(ctx.def.cue)
  const begin = () => {
    accepting = true
    root.dataset.ready = 'yes'
    idle.arm()
  }
  if (ctx.firstTime && !api.reducedMotion()) {
    // The monkey shows the verb once: a see-through rope draws from a balloon toward its twin and back.
    const a = items.find((item) => item.side === 0)!
    const b = items.find((item) => item.side === 1 && isTwin(item.twin, a.twin))!
    clock.later(900, () => {
      rig.fire('greet')
      const rope = makeRope()
      rope.classList.add('ghost')
      layer.append(rope)
      const ax = a.x
      const ay = a.y + BALLOON * 0.62
      const bx = b.x
      const by = b.y + BALLOON * 0.62
      clock.frames(
        2200,
        (t) => {
          const go = t < 0.55 ? ease(t / 0.55) : t < 0.75 ? 1 : 1 - ease((t - 0.75) / 0.25)
          lay(rope, ax, ay, lerp(ax, bx, go), lerp(ay, by, go))
        },
        () => {
          rope.remove()
          begin()
        },
      )
    })
  } else clock.later(400, begin)

  return {
    stop() {
      clock.stop()
      observer.disconnect()
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
    },
  }
}
