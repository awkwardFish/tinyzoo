/**
 * L4 Where's the banana? (track-banana, candy). The banana sits in a see-through balloon; all the
 * balloons turn red and slowly swap places; tap the one with the banana. Right: pop, the banana flies to
 * his hand, munch, clap. Wrong: it turns see-through and empty ("Not here!"), then red again. 2 balloons,
 * then 3 (three rounds). Balloons 80 pt, hit 96 pt.
 */
import { balloonSvg, COLOR_HEX } from '../art.ts'
import { Clock, Idle, bananaToHand, burstAt, ease, handPoint, lerp, mountMonkey, mountPainting, nudge, placeBox, seatBox, v4Art, type V4Context, type V4Level } from './host.ts'
import { makeTrack, type TrackRound } from './rules.ts'

const BODY = 80
const HIT = 96
const SWAP_MS = 950

interface Cup {
  el: HTMLButtonElement
  red: HTMLElement
  clear: HTMLImageElement
  /** Where it started (the banana is in start slot round.banana). */
  start: number
  slot: number
  x: number
  y: number
}

export function createTrack(ctx: V4Context): V4Level {
  const { root, rig, api } = ctx
  const clock = new Clock()
  mountPainting(root, 'candy')
  const monkey = mountMonkey(root, rig)
  const layer = document.createElement('div')
  layer.className = 'mk4-layer'
  root.append(layer)
  const rounds = makeTrack(Math.random)
  let roundIndex = 0
  let cups: Cup[] = []
  let accepting = false
  let w = 0
  let h = 0
  // Element box for an 80 pt round balloon (viewBox 0 0 100 156, body 88 wide).
  const boxW = (BODY * 100) / 88
  const boxH = (boxW * 156) / 100

  const slotX = (n: number, slot: number) => {
    const land = w >= h
    const xs = n === 2 ? (land ? [0.46, 0.7] : [0.4, 0.72]) : land ? [0.38, 0.57, 0.76] : [0.3, 0.53, 0.76]
    return w * xs[slot]!
  }
  const rowY = () => h * (w >= h ? 0.42 : 0.44)

  const put = (cup: Cup, x: number, y: number) => {
    cup.x = x
    cup.y = y
    cup.el.style.transform = `translate(${(x - HIT / 2).toFixed(1)}px, ${(y - (64 / 156) * boxH - (HIT - BODY) / 2).toFixed(1)}px)`
  }

  const layout = () => {
    w = root.clientWidth
    h = root.clientHeight
    placeBox(monkey, seatBox('candy', w, h))
    const round = rounds[roundIndex]
    if (round) for (const cup of cups) if (!cup.el.classList.contains('moving')) put(cup, slotX(round.n, cup.slot), rowY())
  }
  const observer = new ResizeObserver(layout)
  observer.observe(root)

  const idle = new Idle(clock, () => {
    // The banana balloon leans toward the monkey and back.
    const round = rounds[roundIndex]
    const cup = round && cups.find((c) => c.start === round.banana)
    if (!cup) return
    nudge(cup.el.firstElementChild as HTMLElement, -18, 6)
  })

  /** See-through amount: 1 = clear (banana or empty shows), 0 = today's red balloon. */
  const see = (cup: Cup, clear: number) => {
    cup.clear.style.opacity = String(clear)
    cup.red.style.opacity = String(1 - clear * 0.9)
  }

  const build = (round: TrackRound) => {
    layer.replaceChildren()
    cups = Array.from({ length: round.n }, (_, i) => {
      const el = document.createElement('button')
      el.type = 'button'
      el.className = 'mk4-cup'
      el.style.width = el.style.height = `${HIT}px`
      el.setAttribute('aria-label', 'balloon')
      const body = document.createElement('div')
      body.className = 'mk4-cup-body'
      body.style.width = `${boxW.toFixed(1)}px`
      body.style.height = `${boxH.toFixed(1)}px`
      body.style.left = `${((HIT - boxW) / 2).toFixed(1)}px`
      body.style.top = `${((HIT - BODY) / 2).toFixed(1)}px`
      const red = document.createElement('div')
      red.className = 'mk4-cup-red'
      red.style.color = COLOR_HEX.red
      red.innerHTML = balloonSvg('circle', { clip: `mk4cup${roundIndex}${i}` })
      const clear = document.createElement('img')
      clear.className = 'mk4-cup-clear'
      clear.alt = ''
      clear.src = v4Art(i === round.banana ? 'balloon-clear-banana' : 'balloon-clear-empty')
      body.append(red, clear)
      el.append(body)
      layer.append(el)
      const cup: Cup = { el, red, clear, start: i, slot: i, x: 0, y: 0 }
      el.dataset.banana = i === round.banana ? 'yes' : 'no'
      el.addEventListener('pointerdown', (event) => {
        event.preventDefault()
        event.stopPropagation()
        idle.reset()
        onTap(cup)
      })
      see(cup, 1)
      return cup
    })
    layout()
  }

  const swap = (round: TrackRound, k: number, done: () => void) => {
    const [a, b] = round.swaps[k]!
    const ca = cups.find((c) => c.slot === a)!
    const cb = cups.find((c) => c.slot === b)!
    const ax = slotX(round.n, a)
    const bx = slotX(round.n, b)
    const y = rowY()
    ca.el.classList.add('moving')
    cb.el.classList.add('moving')
    api.play('tap', 0.8)
    clock.frames(
      api.reducedMotion() ? SWAP_MS * 1.3 : SWAP_MS,
      (t) => {
        const e = ease(t)
        const arc = Math.sin(Math.PI * e) * h * 0.08
        put(ca, lerp(ax, bx, e), y - arc)
        put(cb, lerp(bx, ax, e), y + arc)
      },
      () => {
        ca.slot = b
        cb.slot = a
        ca.el.classList.remove('moving')
        cb.el.classList.remove('moving')
        done()
      },
    )
  }

  const playRound = () => {
    const round = rounds[roundIndex]!
    build(round)
    accepting = false
    root.dataset.round = String(roundIndex + 1)
    root.dataset.phase = 'watch'
    api.say('Watch the banana!')
    // Show the banana inside, then all turn red, then the swaps.
    clock.later(1600, () => {
      clock.frames(550, (t) => cups.forEach((cup) => see(cup, 1 - t)))
      clock.later(900, () => {
        const next = (k: number) => {
          if (k >= round.swaps.length) {
            accepting = true
            root.dataset.ready = 'yes'
            root.dataset.phase = 'choose'
            api.say("Where's the banana?")
            idle.arm()
            return
          }
          swap(round, k, () => clock.later(260, () => next(k + 1)))
        }
        next(0)
      })
    })
  }

  const onTap = (cup: Cup) => {
    if (!accepting) return
    const round = rounds[roundIndex]!
    if (cup.start === round.banana) {
      accepting = false
      idle.disarm()
      // Pop! The banana shows and flies to his hand; he munches, then claps.
      api.play('pop', 1.1)
      burstAt(ctx, cup.x, cup.y, COLOR_HEX.red, 22)
      cup.red.style.opacity = '0'
      cup.clear.style.opacity = '0'
      const box = seatBox('candy', w, h)
      bananaToHand(ctx, clock, { x: cup.x, y: cup.y }, handPoint(box), Math.max(30, BODY * 0.42), () => {
        roundIndex++
        if (roundIndex >= rounds.length) clock.later(1400, () => ctx.finish(3))
        else clock.later(1500, playRound)
      })
      return
    }
    // Not here: it turns see-through and empty, then red again.
    api.play('boop')
    rig.fire('tap')
    api.say('Not here!')
    clock.frames(1000, (t) => see(cup, Math.sin(Math.PI * t)))
  }

  rig.setFlying(false)
  rig.setHold(false)
  layout()
  if (ctx.firstTime) clock.later(300, () => rig.fire('greet'))
  clock.later(ctx.firstTime ? 1400 : 500, playRound)

  return {
    stop() {
      clock.stop()
      observer.disconnect()
    },
  }
}
