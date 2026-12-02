/**
 * L6 Fly up! (steer, rising sky). He rises by himself with his bunch past branches that stick out from
 * the left and right. Slide a finger anywhere: he follows its sideways movement (relative drag; the
 * settings fallback holds the left or right half). A branch bump is a boing and a sideways nudge, and he
 * keeps rising; leaves only rustle. Bananas sit on the safe side. Gaps narrow and the speed rises slowly.
 * At the top he lands on the banana cloud, munches and claps.
 *
 * The sky is a stack of separate images (bottom, tile x N, top; never one bitmap taller than 4096 px),
 * scrolled together (art/v1/games/monkey/v4/README.md, layout.json).
 */
import { MONKEY_BOX, SEAT_LINE } from '../../../fx/monkeyRig.ts'
import { paintHeld } from '../art.ts'
import { Clock, bananaToHand, burstAt, ease, handPoint, isLand, lerp, mountMonkey, placeBox, rigWidth, v4Art, type V4Context, type V4Level } from './host.ts'
import { hitsCapsule, leanFrom, makeCourse, riseSpeed, type SteerBranch } from './rules.ts'

/** layout.json: branch hit boxes (art px) and the banana cloud's seat point. */
const BRANCH = {
  long: { w: 1931, h: 769, wood: { x0: 0, x1: 1587, y0: 461, y1: 748 }, leaves: { cx: 1646, cy: 285, r: 230 } },
  short: { w: 1371, h: 769, wood: { x0: 0, x1: 1027, y0: 461, y1: 749 }, leaves: { cx: 1086, cy: 285, r: 230 } },
} as const
const CLOUD = { w: 1716, h: 1186, seat: [377, 329] as const, pile: [1290, 470] as const }
const CANOPY = { w: 2560, h: 756 }
const PUFFS = ['cloud-puff-1', 'cloud-puff-2', 'cloud-puff-3', 'cloud-puff-4', 'cloud-puff-5']
const SUNSET_PUFFS = ['cloud-puff-sunset-1', 'cloud-puff-sunset-3', 'cloud-puff-sunset-4']
const PUFF_W: Record<string, number> = { 'cloud-puff-1': 948, 'cloud-puff-2': 844, 'cloud-puff-3': 782, 'cloud-puff-4': 434, 'cloud-puff-5': 754, 'cloud-puff-sunset-1': 948, 'cloud-puff-sunset-3': 782, 'cloud-puff-sunset-4': 434 }
const BUNCH = ['#ff4b5c', '#ffd23a', '#3aa0ff', '#3dce5a', '#ff8a2a']

/** The settings fallback: hold the left or right half of the screen instead of sliding. */
export const STEER_MODE_KEY = 'tinyzoo.steerMode'
function holdHalves(): boolean {
  try {
    return localStorage.getItem(STEER_MODE_KEY) === 'halves'
  } catch {
    return false
  }
}

interface Placed {
  el: HTMLImageElement
  /** World height of its bottom edge (css px above the start, at the start height). */
  bottom: number
}

export function createSteer(ctx: V4Context): V4Level {
  const { root, rig, api } = ctx
  const clock = new Clock()
  const back = document.createElement('div')
  back.className = 'mk4-world mk4-sky'
  const front = document.createElement('div')
  front.className = 'mk4-world mk4-front'
  root.prepend(back)
  const monkey = mountMonkey(root, rig)
  root.append(front)

  let w = root.clientWidth || window.innerWidth
  let h = root.clientHeight || window.innerHeight
  // The course is laid out once in css px for the starting screen height; f rescales it on a resize.
  const h0 = h
  const course = makeCourse(h0, Math.random)
  let f = 1
  const halves = holdHalves()

  // ---------- sizes ----------
  const plate = () => Math.max(w, 2560 / 3)
  /** Branch css per art px: 1/8 at the 390x844 reference; landscape uses the sample's 0.62 (flagged). */
  const branchK = () => (isLand(w, h) ? 0.62 / 8 : Math.min(1.15, w / 390) / 8)
  const boxW = () => (isLand(w, h) ? 0.085 * w : rigWidth(w, h))
  const boxH = () => boxW() * (MONKEY_BOX.h / MONKEY_BOX.w)
  /** Where his body box flies (top edge, screen px), and his seat line there. */
  const flyTop = () => h * (isLand(w, h) ? 0.48 : 0.5)
  const seatScreen = () => flyTop() + boxH() * SEAT_LINE
  const cloudW = () => (isLand(w, h) ? Math.min(300, w * 0.4) : w * 0.62)

  // ---------- the world ----------
  const sky: Placed[] = []
  const puffs: Array<Placed & { x: number; width: number }> = []
  const branchEls: Array<{ el: HTMLImageElement; b: SteerBranch; hitAt: number }> = []
  const bananaEls: Array<{ el: HTMLImageElement; y: number; x: number; got: boolean }> = []
  const canopy = document.createElement('img')
  canopy.className = 'mk4-canopy'
  canopy.alt = ''
  canopy.src = v4Art('steer-canopy')
  front.append(canopy)
  const cloud = document.createElement('img')
  cloud.className = 'mk4-cloud'
  cloud.alt = ''
  cloud.src = v4Art('banana-cloud')

  /**
   * The sky stack (bottom, tile x N, top), edge to edge with no overlap. It scrolls a little slower than
   * the branches (`skyRate`), tuned so that the top plate's sunset fills the screen exactly when he lands.
   */
  let skyRate = 1
  const buildSky = () => {
    for (const p of sky) p.el.remove()
    sky.length = 0
    const P = plate()
    const end = Math.max(1, aEnd())
    // Enough tiles that the sky moves at 70–100% of the branch speed.
    const tiles = Math.max(0, Math.ceil((end * 0.7 + h) / P) - 2)
    skyRate = (P * (tiles + 2) - h) / end
    const names = ['steer-sky-bottom', ...Array.from({ length: tiles }, () => 'steer-sky-tile'), 'steer-sky-top']
    let before: Element | null = back.firstChild as Element | null
    names.forEach((name, i) => {
      const el = document.createElement('img')
      el.className = 'mk4-plate'
      el.alt = ''
      el.src = v4Art(name)
      el.decoding = 'async'
      // Bottom first; each plate drawn after (over) the one below it.
      back.insertBefore(el, before?.nextSibling ?? back.firstChild)
      before = el
      sky.push({ el, bottom: i * P })
    })
  }

  const rng = (() => {
    let s = 7
    return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  })()
  for (let i = 0; i < 9; i++) {
    const at = h0 * 0.9 + (course.length - h0) * (i / 9) + rng() * h0 * 0.3
    const sunset = at > course.length * 0.72
    const list = sunset ? SUNSET_PUFFS : PUFFS
    const name = list[Math.floor(rng() * list.length)]!
    const el = document.createElement('img')
    el.className = 'mk4-puff'
    el.alt = ''
    el.src = v4Art(name)
    back.append(el)
    puffs.push({ el, bottom: at, x: rng(), width: (PUFF_W[name] ?? 700) / 3 })
  }
  for (const b of course.branches) {
    const el = document.createElement('img')
    el.className = 'mk4-branch'
    el.alt = ''
    el.dataset.side = b.side
    el.src = v4Art(`branch-side-${b.side}-${b.long ? 'long' : 'short'}`)
    back.append(el)
    branchEls.push({ el, b, hitAt: -1e9 })
  }
  for (const n of course.bananas) {
    const el = document.createElement('img')
    el.className = 'mk4-banana'
    el.alt = ''
    el.src = v4Art('banana-single')
    back.append(el)
    bananaEls.push({ el, y: n.y, x: n.x, got: false })
  }
  back.append(cloud)

  // ---------- state ----------
  let a = 0
  let x = w / 2
  let tx = w / 2
  let vx = 0
  let lean: 'left' | 'right' | null = null
  let phase: 'intro' | 'fly' | 'glide' | 'land' | 'done' = 'intro'
  let started = 0
  let steering = false
  let liftU = 0
  const aEnd = () => seatScreen() - h + course.length * f

  /** Screen top of something whose world bottom is `bottom` and height `height`. */
  const screenTop = (bottom: number, height: number) => h - bottom - height + a

  const cloudGeo = () => {
    const cw = cloudW()
    const k = cw / CLOUD.w
    const ch = CLOUD.h * k
    const left = (w - cw) / 2
    const bottom = course.length * f - (ch - CLOUD.seat[1] * k)
    return { cw, ch, k, left, bottom, seatX: left + CLOUD.seat[0] * k }
  }

  const branchGeo = (item: (typeof branchEls)[number]) => {
    const art = item.b.long ? BRANCH.long : BRANCH.short
    const k = branchK()
    const iw = art.w * k
    const ih = art.h * k
    const midY = h - item.b.y * f + a
    const top = midY - ((art.wood.y0 + art.wood.y1) / 2) * k
    const left = item.b.side === 'left' ? -4 : w - iw + 4
    // Right-hand branches are mirrors: their wood runs from (w - x1) to the screen edge.
    const wood =
      item.b.side === 'left'
        ? { x0: left + art.wood.x0 * k, x1: left + art.wood.x1 * k, y0: top + art.wood.y0 * k, y1: top + art.wood.y1 * k }
        : { x0: left + (art.w - art.wood.x1) * k, x1: left + iw, y0: top + art.wood.y0 * k, y1: top + art.wood.y1 * k }
    const lx = item.b.side === 'left' ? art.leaves.cx : art.w - art.leaves.cx
    const leaves = { cx: left + lx * k, cy: top + art.leaves.cy * k, r: art.leaves.r * k }
    return { left, top, iw, ih, wood, leaves }
  }

  const render = () => {
    const P = plate()
    for (const p of sky) {
      p.el.style.width = p.el.style.height = `${(P + 1).toFixed(1)}px`
      p.el.style.left = `${((w - P) / 2).toFixed(1)}px`
      p.el.style.top = `${(h - p.bottom - P + a * skyRate).toFixed(1)}px`
    }
    const ch = (P * CANOPY.h) / CANOPY.w
    canopy.style.width = `${P.toFixed(1)}px`
    canopy.style.left = `${((w - P) / 2).toFixed(1)}px`
    canopy.style.top = `${screenTop(-ch * 0.08, ch).toFixed(1)}px`
    for (const p of puffs) {
      const pw = p.width * Math.min(1, w / 600)
      p.el.style.width = `${pw.toFixed(1)}px`
      p.el.style.left = `${(p.x * (w - pw)).toFixed(1)}px`
      // Puffs drift a little slower than the branches (parallax).
      p.el.style.top = `${(h - p.bottom * f + a * 0.85 - pw * 0.5).toFixed(1)}px`
    }
    for (const item of branchEls) {
      const g = branchGeo(item)
      item.el.style.width = `${g.iw.toFixed(1)}px`
      item.el.style.left = `${g.left.toFixed(1)}px`
      item.el.style.top = `${g.top.toFixed(1)}px`
    }
    const bw = Math.max(44, Math.min(56, boxW() * 0.5))
    for (const n of bananaEls) {
      n.el.style.width = `${bw}px`
      n.el.style.left = `${(n.x * w - bw / 2).toFixed(1)}px`
      n.el.style.top = `${(h - n.y * f + a - bw / 2).toFixed(1)}px`
    }
    const c = cloudGeo()
    cloud.style.width = `${c.cw.toFixed(1)}px`
    cloud.style.left = `${c.left.toFixed(1)}px`
    cloud.style.top = `${screenTop(c.bottom, c.ch).toFixed(1)}px`
    const bw2 = boxW()
    const top = lerp(h * 0.78, flyTop(), liftU)
    placeBox(monkey, { left: x - bw2 / 2, top, width: bw2 })
  }

  const layout = () => {
    const nw = root.clientWidth || w
    const nh = root.clientHeight || h
    if (nw === w && nh === h && sky.length) return render()
    w = nw
    h = nh
    f = h / h0
    x = Math.min(w - boxW() / 2, Math.max(boxW() / 2, x))
    tx = Math.min(w - boxW() / 2, Math.max(boxW() / 2, tx))
    buildSky()
    render()
  }
  const observer = new ResizeObserver(layout)
  observer.observe(root)
  buildSky()
  render()

  // ---------- control ----------
  let pointer: { id: number; x: number } | null = null
  let holdDir = 0
  const clampX = (v: number) => Math.min(w - boxW() * 0.45, Math.max(boxW() * 0.45, v))
  const onDown = (event: PointerEvent) => {
    // The home and map buttons keep their own taps.
    if (pointer || (event.target as Element | null)?.closest('button')) return
    pointer = { id: event.pointerId, x: event.clientX }
    const box = root.getBoundingClientRect()
    holdDir = event.clientX - box.left < w / 2 ? -1 : 1
    try {
      root.setPointerCapture(event.pointerId)
    } catch {
      /* synthetic pointers */
    }
  }
  const onMove = (event: PointerEvent) => {
    if (!pointer || event.pointerId !== pointer.id) return
    const dx = event.clientX - pointer.x
    pointer.x = event.clientX
    if (steering && !halves) tx = clampX(tx + dx)
    if (halves) holdDir = event.clientX - root.getBoundingClientRect().left < w / 2 ? -1 : 1
  }
  const onUp = (event: PointerEvent) => {
    if (pointer && event.pointerId === pointer.id) pointer = null
  }
  root.addEventListener('pointerdown', onDown)
  root.addEventListener('pointermove', onMove)
  root.addEventListener('pointerup', onUp)
  root.addEventListener('pointercancel', onUp)

  const setLean = (next: 'left' | 'right' | null) => {
    if (next === lean) return
    lean = next
    // Never both at once: clear the other side first.
    rig.setBool(next === 'left' ? 'leanRight' : 'leanLeft', false)
    if (next) rig.setBool(next === 'left' ? 'leanLeft' : 'leanRight', true)
    else {
      rig.setBool('leanLeft', false)
      rig.setBool('leanRight', false)
    }
    monkey.dataset.lean = next ?? ''
  }

  // ---------- the flight ----------
  const step = (dt: number, now: number) => {
    if (phase === 'done' || phase === 'land') return phase !== 'done'
    const t = (now - started) / 1000
    liftU = ease(Math.min(1, t / 2.6))
    const speed = (api.reducedMotion() ? 0.8 : 1) * (phase === 'intro' ? 0.55 : 1)
    a = Math.min(aEnd(), a + riseSpeed(h, a / f, course.length) * dt * speed)
    if (phase === 'intro') {
      // He shows the verb once: drifting left, right, back to the middle by himself.
      const k = Math.min(1, t / 2.8)
      tx = clampX(w / 2 + Math.sin(k * Math.PI * 2) * w * 0.18)
      if (t >= 2.8) {
        phase = 'fly'
        steering = true
        tx = clampX(x)
        root.dataset.ready = 'yes'
      }
    }
    if (phase === 'fly' && halves && pointer) tx = clampX(tx + holdDir * w * 0.55 * dt)
    const c = cloudGeo()
    if (phase === 'fly' && a > aEnd() - h * 0.55) {
      phase = 'glide'
      steering = false
    }
    if (phase === 'glide') tx = clampX(c.seatX)
    const before = x
    x += (tx - x) * Math.min(1, dt * 9)
    vx = lerp(vx, (x - before) / Math.max(dt, 1e-3), Math.min(1, dt * 10))
    setLean(phase === 'glide' && Math.abs(tx - x) < 8 ? null : leanFrom(vx, lean))
    // Bumps: the wood only (leaves rustle). A boing and a sideways nudge; he keeps rising.
    const bw = boxW()
    const top = lerp(h * 0.78, flyTop(), liftU)
    const cx = x
    const cy = top + boxH() * 0.52
    const r = bw * 0.3
    for (const item of branchEls) {
      const g = branchGeo(item)
      if (g.wood.y1 < cy - r * 3 || g.wood.y0 > cy + r * 3) continue
      if (hitsCapsule(cx, cy, r, g.wood) && now - item.hitAt > 700) {
        item.hitAt = now
        api.play('boing')
        const away = item.b.side === 'left' ? 1 : -1
        tx = clampX((item.b.side === 'left' ? g.wood.x1 : g.wood.x0) + away * (r + 18))
        x += away * 10
        item.el.animate([{ translate: '0 0' }, { translate: '0 -5px' }, { translate: '0 3px' }, { translate: '0 0' }], { duration: 420 })
        monkey.dataset.bump = String(Number(monkey.dataset.bump ?? 0) + 1)
      } else if (Math.hypot(cx - g.leaves.cx, cy - g.leaves.cy) < r + g.leaves.r && !item.el.classList.contains('rustle')) {
        item.el.classList.add('rustle')
        clock.later(500, () => item.el.classList.remove('rustle'))
      }
    }
    for (const n of bananaEls) {
      if (n.got) continue
      const ny = h - n.y * f + a
      if (Math.abs(ny - cy) < boxH() * 0.5 && Math.abs(n.x * w - cx) < bw * 0.55 + 18) {
        n.got = true
        api.play('chime', 1.1)
        burstAt(ctx, n.x * w, ny, '#ffd23a', 14)
        n.el.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.6' }], { duration: 320, fill: 'forwards' })
        monkey.dataset.bananas = String(bananaEls.filter((b) => b.got).length)
      }
    }
    render()
    if (a >= aEnd() - 0.5 && Math.abs(x - c.seatX) < 3) land()
    return true
  }

  /** On the cloud: flying off, let go of the bunch, munch a banana from the pile, clap. */
  const land = () => {
    phase = 'land'
    setLean(null)
    x = cloudGeo().seatX
    render()
    rig.setFlying(false)
    api.play('pop', 0.8)
    clock.later(900, () => {
      rig.setHold(false)
      const c = cloudGeo()
      const top = flyTop()
      const box = { left: x - boxW() / 2, top, width: boxW(), height: boxH() }
      const from = { x: c.left + CLOUD.pile[0] * c.k, y: screenTop(c.bottom, c.ch) + CLOUD.pile[1] * c.k }
      clock.later(700, () =>
        bananaToHand(ctx, clock, from, handPoint(box), Math.max(28, boxW() * 0.34), () => {
          phase = 'done'
          api.particles.confetti(api.reducedMotion(), false)
          clock.later(1900, () => ctx.finish(3))
        }),
      )
    })
  }

  // ---------- start ----------
  api.say(ctx.def.cue)
  void paintHeld({ shape: 'circle', color: BUNCH[0]!, colors: BUNCH, count: 5, bunch: true }).then((art) => rig.setHeld(art))
  rig.setHold(true)
  clock.later(450, () => rig.setFlying(true))
  // The sky, canopy and monkey appear together: wait for the first plate and the canopy (at most 2 s).
  back.style.visibility = front.style.visibility = monkey.style.visibility = 'hidden'
  const decode = (el: HTMLImageElement) => el.decode().catch(() => undefined)
  void Promise.race([Promise.all([decode(sky[0]!.el), decode(canopy)]), new Promise((done) => clock.later(2000, () => done(null)))]).then(() => {
    if (clock.dead) return
    back.style.visibility = front.style.visibility = monkey.style.visibility = ''
    started = performance.now()
    if (!ctx.firstTime || api.reducedMotion()) {
      phase = 'fly'
      steering = true
      root.dataset.ready = 'yes'
    }
    clock.later(200, () => clock.loop(step))
  })

  return {
    stop() {
      clock.stop()
      observer.disconnect()
      setLean(null)
      rig.setFlying(false)
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
    },
  }
}
