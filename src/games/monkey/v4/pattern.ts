/**
 * L5 What comes next? (pattern, night). A garland across the top reads red-blue-red-blue and a glowing
 * gap. Two still balloons wait by the monkey; tap the one that comes next and it flies into the gap (a
 * xylophone note), and the garland slides on. Wrong: it starts toward the gap and bounces back, the gap
 * pulses. Four gaps, then the garland plays a run. Choices 74 pt, hit 96 pt.
 */
import { COLOR_HEX } from '../art.ts'
import type { BalloonColor } from '../logic.ts'
import { Clock, Idle, balloonEl, burstAt, ease, lerp, mountMonkey, mountPainting, nudge, placeBox, seatBox, type V4Context, type V4Level } from './host.ts'
import { PATTERN_GAPS, patternAt, patternChoices } from './rules.ts'

const CHOICE = 74
const HIT = 96
const SHOWN = 4

export function createPattern(ctx: V4Context): V4Level {
  const { root, rig, api } = ctx
  const clock = new Clock()
  mountPainting(root, 'night')
  const monkey = mountMonkey(root, rig)
  const layer = document.createElement('div')
  layer.className = 'mk4-layer'
  root.append(layer)
  const string = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  string.setAttribute('class', 'mk4-garland-string')
  layer.append(string)
  const gapEl = document.createElement('div')
  gapEl.className = 'mk4-gap'
  layer.append(gapEl)
  let filled = 0
  let accepting = false
  let w = 0
  let h = 0
  /** Garland balloons by pattern index. */
  const beads = new Map<number, HTMLElement>()
  let choices: Array<{ color: BalloonColor; el: HTMLButtonElement; x: number; y: number }> = []

  const geo = () => {
    const land = w >= h
    const size = Math.round(Math.min(52, Math.max(40, (land ? h : w) * 0.12)))
    const sp = size * 1.4
    const y = h * (land ? 0.3 : 0.28)
    // Four beads and the gap, centred right of the monkey in landscape, across the screen in portrait.
    const span = sp * SHOWN
    const x0 = land ? w * 0.56 - span / 2 : (w - span) / 2
    return { size, sp, y, x0 }
  }
  /** Bead k on screen (0..3 beads, 4 the gap). */
  const beadX = (k: number) => {
    const g = geo()
    return g.x0 + k * g.sp
  }
  const beadY = (x: number) => {
    const g = geo()
    return g.y + Math.sin((x / Math.max(1, w)) * Math.PI) * 10
  }

  const placeBead = (el: HTMLElement, x: number, y: number, size: number) => {
    const bw = (size * 100) / 88
    el.style.width = `${bw.toFixed(1)}px`
    el.style.height = `${((bw * 156) / 100).toFixed(1)}px`
    el.style.transform = `translate(${(x - bw / 2).toFixed(1)}px, ${(y + 6).toFixed(1)}px)`
  }

  /** Lay the garland with `shift` beads of slide still to go (1 = just filled, sliding left). */
  const drawGarland = (shift = 0) => {
    const g = geo()
    string.setAttribute('viewBox', `0 0 ${w} ${h}`)
    string.setAttribute('width', String(w))
    string.setAttribute('height', String(h))
    string.innerHTML = `<path d="M-10 ${g.y - 14} Q ${w / 2} ${g.y + 22} ${w + 10} ${g.y - 14}" fill="none" stroke="#e8d8b0" stroke-width="3"/>`
    for (const [index, el] of beads) {
      // Bead `index` sits `SHOWN` places left of the gap once `filled` gaps are done.
      const slot = index - filled + shift
      const x = beadX(slot)
      if (slot < -1.5) {
        el.remove()
        beads.delete(index)
        continue
      }
      el.style.opacity = slot < -0.5 ? String(Math.max(0, 1 + (slot + 0.5) * 2)) : '1'
      placeBead(el, x, beadY(x), g.size)
    }
    const gx = beadX(SHOWN + shift)
    const gs = g.size * 1.12
    gapEl.style.width = `${gs}px`
    gapEl.style.height = `${gs * 1.2}px`
    gapEl.style.transform = `translate(${(gx - gs / 2).toFixed(1)}px, ${(beadY(gx) + 4).toFixed(1)}px)`
  }

  const choiceSpot = (j: number) => {
    const land = w >= h
    return land ? { x: w * (j ? 0.74 : 0.56), y: h * 0.7 } : { x: w * (j ? 0.84 : 0.6), y: h * 0.68 }
  }
  const placeChoice = (c: { el: HTMLButtonElement; x: number; y: number }, x: number, y: number, scale = 1) => {
    c.x = x
    c.y = y
    c.el.style.transform = `translate(${(x - HIT / 2).toFixed(1)}px, ${(y - HIT / 2).toFixed(1)}px) scale(${scale.toFixed(3)})`
  }

  const layout = () => {
    w = root.clientWidth
    h = root.clientHeight
    placeBox(monkey, seatBox('night', w, h))
    drawGarland()
    choices.forEach((c, j) => {
      if (!c.el.classList.contains('moving')) {
        const s = choiceSpot(j)
        placeChoice(c, s.x, s.y)
      }
    })
  }
  const observer = new ResizeObserver(layout)
  observer.observe(root)

  const addBead = (index: number) => {
    const el = balloonEl(patternAt(index), 'circle', 40, 'mk4-bead')
    layer.append(el)
    beads.set(index, el)
  }
  for (let i = 0; i < SHOWN; i++) addBead(i)

  const idle = new Idle(clock, () => {
    const right = choices.find((c) => c.color === patternAt(filled + SHOWN))
    if (!right) return
    const gx = beadX(SHOWN)
    const d = Math.hypot(gx - right.x, beadY(gx) - right.y) || 1
    nudge(right.el.firstElementChild as HTMLElement, ((gx - right.x) / d) * 20, ((beadY(gx) - right.y) / d) * 20)
    gapEl.classList.remove('pulse')
    void gapEl.offsetWidth
    gapEl.classList.add('pulse')
  })

  const offer = () => {
    for (const c of choices) c.el.remove()
    const order = patternChoices(filled + SHOWN, Math.random)
    choices = order.map((color, j) => {
      const el = document.createElement('button')
      el.type = 'button'
      el.className = 'mk4-choice'
      el.dataset.color = color
      el.style.width = el.style.height = `${HIT}px`
      el.setAttribute('aria-label', `${color} balloon`)
      const ball = balloonEl(color, 'circle', CHOICE)
      ball.style.left = `${((HIT - (CHOICE * 100) / 88) / 2).toFixed(1)}px`
      ball.style.top = `${((HIT - CHOICE) / 2).toFixed(1)}px`
      el.append(ball)
      layer.append(el)
      const c = { color, el, x: 0, y: 0 }
      const s = choiceSpot(j)
      placeChoice(c, s.x, s.y, 0.2)
      clock.frames(320, (t) => placeChoice(c, s.x, s.y, 0.2 + 0.8 * ease(t)))
      el.addEventListener('pointerdown', (event) => {
        event.preventDefault()
        event.stopPropagation()
        idle.reset()
        pick(c)
      })
      return c
    })
    accepting = true
    root.dataset.ready = 'yes'
    root.dataset.gap = String(filled + 1)
    root.dataset.want = patternAt(filled + SHOWN)
    idle.arm()
  }

  const pick = (c: (typeof choices)[number]) => {
    if (!accepting) return
    const want = patternAt(filled + SHOWN)
    const gx = beadX(SHOWN)
    const gy = beadY(gx) + 6 + (geo().size * 64) / 88
    const from = { x: c.x, y: c.y }
    c.el.classList.add('moving')
    if (c.color !== want) {
      // It starts toward the gap and bounces back; the gap pulses.
      api.play('boop')
      rig.fire('tap')
      gapEl.classList.remove('pulse')
      void gapEl.offsetWidth
      gapEl.classList.add('pulse')
      clock.frames(
        700,
        (t) => {
          const k = Math.sin(Math.PI * t) * 0.35
          placeChoice(c, lerp(from.x, gx, k), lerp(from.y, gy, k))
        },
        () => c.el.classList.remove('moving'),
      )
      api.say('What comes next?')
      return
    }
    accepting = false
    idle.disarm()
    const other = choices.find((o) => o !== c)
    other?.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' })
    const size = geo().size
    clock.frames(
      api.reducedMotion() ? 300 : 600,
      (t) => {
        const e = ease(t)
        const arc = Math.sin(Math.PI * t) * 50
        placeChoice(c, lerp(from.x, gx, e), lerp(from.y, gy, e) - arc, lerp(1, size / CHOICE, e))
      },
      () => {
        // A xylophone note per fill, rising.
        api.play('chime', 1 + filled * 0.12)
        api.play('pop', 1.3)
        rig.fire('happy')
        burstAt(ctx, gx, gy, COLOR_HEX[c.color], 14)
        c.el.remove()
        choices = choices.filter((o) => o !== c)
        addBead(filled + SHOWN)
        filled++
        if (filled >= PATTERN_GAPS) {
          for (const o of choices) o.el.remove()
          choices = []
          gapEl.hidden = true
          drawGarland(0)
          finale()
          return
        }
        // The garland slides on by one, showing a new gap.
        clock.frames(
          api.reducedMotion() ? 200 : 600,
          (t) => drawGarland(1 - ease(t)),
          () => clock.later(200, offer),
        )
        drawGarland(1)
      },
    )
  }

  /** The garland plays a run and twinkles, he claps. */
  const finale = () => {
    const list = [...beads.entries()].filter(([, el]) => el.style.opacity !== '0').sort((a, b) => a[0] - b[0])
    list.forEach(([, el], k) => {
      clock.later(160 * k, () => {
        api.play('chime', 1 + k * 0.1)
        el.animate([{ scale: '1' }, { scale: '1.18' }, { scale: '1' }], { duration: 360, easing: 'ease-out' })
      })
    })
    clock.later(160 * list.length + 300, () => {
      rig.fire('clap')
      api.play('cheer')
      api.particles.confetti(api.reducedMotion(), false)
      clock.later(1900, () => ctx.finish(3))
    })
  }

  rig.setFlying(false)
  rig.setHold(false)
  layout()
  api.say(ctx.def.cue)
  if (ctx.firstTime && !api.reducedMotion()) {
    // The monkey shows the verb once: he greets, the gap pulses, the garland glows bead by bead.
    clock.later(500, () => rig.fire('greet'))
    clock.later(900, () => {
      ;[...beads.values()].forEach((el, k) => clock.later(220 * k, () => el.animate([{ scale: '1' }, { scale: '1.15' }, { scale: '1' }], { duration: 320 })))
      clock.later(220 * SHOWN, () => gapEl.classList.add('pulse'))
    })
    clock.later(2300, offer)
  } else clock.later(500, offer)

  return {
    stop() {
      clock.stop()
      observer.disconnect()
    },
  }
}
