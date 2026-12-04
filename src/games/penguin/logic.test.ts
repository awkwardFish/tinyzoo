import { describe, expect, it } from 'vitest'
import { buildCourse, bumpTop, level1, orderStrip, type CourseObject, type LevelDef, type SlopeKind } from './course.ts'
import { KNOBS } from './knobs.ts'
import { devStart, labelsChoice } from './dev.ts'
import { cleanLine, hopOnly, hopSpeed, launchLift, onlyAtWalls, simulate, startState, step, tap, type SkiEvent, type SkiState } from './logic.ts'

const course = buildCourse(level1())
const never = () => false
const ORDER = 'S1 O1 O2 O3 S2 O4 O5 O6 O7 S3 S4 C1 R1 G1 F1'

/** A one-piece test course with the ramp, a sea and a gate at its end. */
function single(kind: SlopeKind, length: number) {
  const end: CourseObject[] = [
    { id: 'R1', type: 'ramp', on: 'S1', at: 'end' },
    { id: 'G1', type: 'gap', on: 'S1', at: 'end', length: 100 },
    { id: 'F1', type: 'gate', on: 'G1', at: 100 },
  ]
  return buildCourse({ level: 0, slopes: [{ id: 'S1', kind, length }], objects: end })
}
const flat = single('flat', 4000)

/** Speed after skiing a long way on one slope kind (nothing in the way). */
function cruise(kind: 'gentle' | 'steeper') {
  const c = single(kind, 20000)
  const s = startState(c)
  for (let t = 0; t < 20; t += 1 / 120) step(s, c, 1 / 120)
  return s.speed
}

/** Air time and peak height (above takeoff) of one jump from state s. */
function flight(s: SkiState, c = course) {
  const y0 = s.y
  let top = y0
  let t = 0
  while (s.mode === 'air') {
    step(s, c, 1 / 240)
    t += 1 / 240
    top = Math.max(top, s.y)
  }
  return { air: t, peak: top - y0 }
}

const allIds = () => [...course.bumps.map((b) => b.id), ...course.walls.map((w) => w.id)]
const slopeById = (id: string) => course.slopes.find((p) => p.id === id)!
const bumpById = (id: string) => course.bumps.find((b) => b.id === id)!

/** A state at x and speed with every obstacle out of the way except `keep`. */
function at(x: number, speed: number, keep: string[] = []) {
  const s = startState(course, KNOBS, { x, speed })
  s.passed = allIds().filter((id) => !keep.includes(id))
  return s
}

/** Ride from x at speed with nothing in the way until he passes `to`. */
function coast(x: number, speed: number, to: number) {
  const s = at(x, speed)
  let min = speed
  while (s.x < to) {
    const before = s.x
    step(s, course, 1 / 120)
    expect(s.x).toBeGreaterThanOrEqual(before)
    min = Math.min(min, s.speed)
  }
  return { speed: s.speed, min, time: s.time }
}

/** Step until a condition, collecting events. */
function until(s: SkiState, done: (s: SkiState) => boolean, limit = 20) {
  const events: SkiEvent[] = []
  for (let t = 0; t < limit && !done(s); t += 1 / 120) events.push(...step(s, course, 1 / 120))
  return events
}

describe('Level 1 shape', () => {
  it(`has its 15 labelled pieces in order: ${ORDER}`, () => {
    expect(orderStrip(course)).toBe(ORDER)
    expect(course.labels.map((l) => l.text)).toEqual([
      'S1',
      'O1 bump',
      'O2 bump',
      'O3 bump',
      'S2',
      'O4 bump',
      'O5 bump',
      'O6 bump',
      'O7 long bump',
      'S3',
      'S4',
      'C1 wall',
      'R1',
      'G1',
      'F1 gate',
    ])
  })

  it('places everything at the course x in spec §10', () => {
    expect(course.slopes.map((p) => [p.id, p.kind, p.start, p.end])).toEqual([
      ['S1', 'gentle', 0, 1010],
      ['S2', 'steeper', 1010, 3810],
      ['S3', 'uphill', 3810, 4460],
      ['S4', 'steeper', 4460, 5760],
    ])
    expect(course.bumps.map((b) => [b.id, b.x])).toEqual([
      ['O1', 260],
      ['O2', 560],
      ['O3', 860],
      ['O4', 1260],
      ['O5', 1860],
      ['O6', 2560],
      ['O7', 3160],
    ])
    const o7 = bumpById('O7')
    expect([o7.kind, o7.x - o7.width / 2, o7.x + o7.width / 2, o7.height]).toEqual(['long bump', 3050, 3270, 22])
    expect(course.walls.map((w) => [w.id, w.x])).toEqual([['C1', 4940]])
    expect([course.ramp.start, course.ramp.lip]).toEqual([5650, 5760])
    expect([course.gap.start, course.gap.end]).toEqual([5760, 5760 + KNOBS.gapLength])
    expect(course.gate.x).toBe(course.gap.end + KNOBS.f1At)
  })

  it('has six ordinary bumps, one long bump, one wall, and no snowman, shelf, wind or slush', () => {
    const def = level1()
    const kinds = def.objects.flatMap((o) => (o.type === 'obstacle' ? [o.kind] : []))
    expect(kinds).toEqual(['bump', 'bump', 'bump', 'bump', 'bump', 'bump', 'long bump'])
    expect(def.objects.every((o) => o.type !== 'shelf' && o.type !== 'wind')).toBe(true)
  })

  it('the sea is wide: clearly wider than a short gap', () => {
    expect(KNOBS.gapLength).toBeGreaterThanOrEqual(1.5 * 200)
    expect(course.ground((course.gap.start + course.gap.end) / 2)).toBeNull()
    expect(course.ground(course.gap.end + 10)).toBeCloseTo(course.iceTop, 1)
  })

  it('moving one object never moves the others or the slope (stable ids)', () => {
    const moved: LevelDef = level1()
    moved.objects = moved.objects.map((o) => (o.id === 'O2' ? { ...o, at: 400 } : o.id === 'C1' ? { ...o, at: 300 } : o))
    const other = buildCourse(moved)
    expect(other.bumps.find((b) => b.id === 'O2')!.x).not.toBe(bumpById('O2').x)
    expect(other.walls[0]!.x).not.toBe(course.walls[0]!.x)
    for (const id of ['O1', 'O3', 'O4', 'O5', 'O6', 'O7']) expect(other.bumps.find((b) => b.id === id)).toEqual(bumpById(id))
    expect([other.ramp, other.gap, other.gate, other.slopes]).toEqual([course.ramp, course.gap, course.gate, course.slopes])
    expect(orderStrip(other)).toBe(ORDER)
  })

  it('goes down S1, steeper down S2, up S3, steeper down S4', () => {
    const drop = (id: string) => {
      const p = slopeById(id)
      return (course.base(p.start + 100) - course.base(p.end - 100)) / (p.end - p.start - 200)
    }
    expect(drop('S1')).toBeGreaterThan(0)
    expect(drop('S2')).toBeGreaterThan(drop('S1') * 4)
    expect(drop('S3')).toBeLessThan(0)
    expect(drop('S4')).toBeCloseTo(drop('S2'), 2)
  })

  it('something to jump comes about every 1.5–2.5 s on a clean ride', () => {
    const s = at(0, KNOBS.startSpeed)
    const marks = course.bumps.map((b) => b.x)
    const times: number[] = []
    while (times.length < marks.length) {
      step(s, course, 1 / 120)
      while (times.length < marks.length && s.x >= marks[times.length]!) times.push(s.time)
    }
    expect(times[0]).toBeLessThan(2.5)
    for (const d of times.slice(1).map((t, i) => t - times[i]!)) {
      expect(d).toBeGreaterThan(1.5)
      expect(d).toBeLessThan(2.5)
    }
  })
})

describe('speed', () => {
  it('the steeper slope cruises 2.5× the gentle one', () => {
    expect(cruise('gentle')).toBeCloseTo(150, 0)
    expect(cruise('steeper')).toBeCloseTo(375, 0)
  })

  it('reaching the steeper cruise takes several seconds (about 3–4 s from the gentle cruise)', () => {
    const s = at(slopeById('S2').start, cruise('gentle'))
    for (let t = 0; t < 1; t += 1 / 120) step(s, course, 1 / 120)
    expect(s.speed).toBeLessThan(300)
    while (s.speed < 0.9 * 375) step(s, course, 1 / 120)
    expect(s.time).toBeGreaterThan(3)
    expect(s.time).toBeLessThan(4.2)
  })

  it('on a clean line he reaches the steeper cruise before the uphill', () => {
    const s = startState(course)
    const policy = cleanLine()
    while (s.x < slopeById('S3').start) {
      if (policy(s, course)) tap(s, course)
      step(s, course, 1 / 120)
    }
    expect(s.speed).toBeGreaterThan(0.95 * 375)
  })

  it('the uphill slows him gradually but never stops him and never sends him back', () => {
    const s3 = slopeById('S3')
    const from = s3.start + KNOBS.slopeBlend
    for (const v of [375, 300, 200, 130, KNOBS.minSpeed]) {
      const up = coast(from, v, s3.end - KNOBS.slopeBlend)
      expect(up.min).toBeGreaterThanOrEqual(KNOBS.minSpeed)
      expect(up.speed).toBeLessThanOrEqual(v)
    }
    expect(coast(s3.start, 375, s3.end).time).toBeGreaterThan(2)
  })

  it('a fast entry to the uphill is still clearly faster at the top than a slow entry', () => {
    const s3 = slopeById('S3')
    expect(coast(s3.start, 375, s3.end).speed).toBeGreaterThan(160)
    expect(coast(s3.start, 200, s3.end).speed).toBeLessThan(KNOBS.minSpeed * 1.4)
  })

  it('hopping up the uphill does not keep downhill speed', () => {
    const s3 = slopeById('S3')
    const skiing = at(s3.start + 100, 340)
    const hopping = at(s3.start + 100, 340)
    for (let t = 0; t < 1.5; t += 1 / 120) {
      if (hopping.mode === 'ski') tap(hopping, course)
      step(skiing, course, 1 / 120)
      step(hopping, course, 1 / 120)
    }
    expect(hopping.speed).toBeLessThan(300)
    expect(Math.abs(hopping.speed - skiing.speed)).toBeLessThan(25)
  })

  it('in the air over a downhill the hill only ever helps him recover, never slows him', () => {
    const s = at(slopeById('S2').start + 200, 200)
    tap(s, course)
    let last = s.speed
    while (s.mode === 'air') {
      step(s, course, 1 / 120)
      expect(s.speed).toBeGreaterThanOrEqual(last)
      last = s.speed
    }
    expect(last).toBeGreaterThan(200)
  })

  it('never slides backwards and never stops on the course except waiting at the wall', () => {
    for (const policy of [onlyAtWalls(), cleanLine()]) {
      const run = simulate(course, policy)
      expect(run.maxBackStep).toBeLessThanOrEqual(0)
      expect(run.minSpeed).toBeGreaterThanOrEqual(KNOBS.minSpeed)
    }
  })
})

describe('jumps', () => {
  it('one tap is a 90 pt hop at any speed; speed only changes the distance', () => {
    const hop = (speed: number) => {
      const s = startState(flat, KNOBS, { x: 200, speed })
      const x0 = s.x
      tap(s, flat)
      return { ...flight(s, flat), distance: s.x - x0 }
    }
    const slow = hop(150)
    const fast = hop(375)
    expect(slow.peak).toBeCloseTo(90, 0)
    expect(fast.peak).toBeCloseTo(slow.peak, 0)
    expect(fast.distance).toBeGreaterThan(slow.distance * 2.3)
  })

  it('a hop hangs about a second', () => {
    const s = startState(flat, KNOBS, { x: 200, speed: 150 })
    tap(s, flat)
    const { air } = flight(s, flat)
    expect(air).toBeGreaterThan(0.9)
    expect(air).toBeLessThan(1.15)
  })

  it('a double tap on the ground is one jump, not a higher jump and not a trick', () => {
    const s = at(300, 200)
    expect(tap(s, course)).toEqual([{ type: 'hop' }])
    step(s, course, 1 / 60)
    expect(tap(s, course)).toEqual([])
    expect(s.vy).toBeLessThanOrEqual(hopSpeed())
    expect(s.trick).toBe(-1)
  })

  it('a second tap once clearly in the air is a trick, and never changes the landing', () => {
    const s = at(300, 200)
    const twin = at(300, 200)
    tap(s, course)
    tap(twin, course)
    let tricked = false
    while (s.mode === 'air') {
      step(s, course, 1 / 120)
      step(twin, course, 1 / 120)
      if (!tricked && s.airTime >= KNOBS.trickDelay) {
        expect(tap(s, course)).toEqual([{ type: 'trick' }])
        tricked = true
      }
    }
    expect(tricked).toBe(true)
    expect([s.x, s.y, s.speed]).toEqual([twin.x, twin.y, twin.speed])
  })

  it('the ramp jump hangs longer and goes higher than a hop', () => {
    const v = simulate(course, cleanLine()).lipSpeed
    const hopper = startState(flat, KNOBS, { x: 200, speed: v })
    tap(hopper, flat)
    const hop = flight(hopper, flat)
    const s = at(course.ramp.lip - 2, v)
    while (!s.fromRamp) step(s, course, 1 / 240)
    const ramp = flight(s)
    expect(ramp.air).toBeGreaterThan(hop.air * 1.3)
    expect(ramp.peak).toBeGreaterThan(hop.peak * 1.4)
  })

  it('tricks off the ramp never change whether he clears or where he lands', () => {
    const from = { x: course.ramp.start - 5, speed: 352 }
    const plain = simulate(course, never, KNOBS, from)
    const tricky = simulate(course, (s) => s.mode === 'air' && s.fromRamp && s.airTime > KNOBS.trickDelay, KNOBS, from)
    expect(tricky.outcome).toBe(plain.outcome)
    expect(tricky.landX).toBe(plain.landX)
  })
})

describe('lip tap', () => {
  /** Ride onto the ramp at speed v, tapping once when x first reaches tapAt (or never), until launch. */
  function launch(v: number, tapAt: number | null) {
    const s = at(course.ramp.start + 1, v) // already on the ramp, where his speed holds
    let tapped = false
    const events: SkiEvent[] = []
    while (!s.fromRamp) {
      if (tapAt !== null && !tapped && s.x >= tapAt) {
        tapped = true
        expect(tap(s, course)).toEqual([]) // a tap on the ramp never lifts him off early
        expect(s.mode).toBe('ski')
      }
      events.push(...step(s, course, 1 / 240))
    }
    return { vy: s.vy, events }
  }

  it('a tap at the takeoff (the last 16 pt of the ramp) adds lipBonusPerSpeed × lip speed', () => {
    for (const v of [150, 352]) {
      const plain = launch(v, null)
      const lip = launch(v, course.ramp.lip - KNOBS.lipTapLength + 2)
      expect(plain.vy).toBeCloseTo(launchLift(v, false), 5)
      expect(lip.vy - plain.vy).toBeCloseTo(KNOBS.lipBonusPerSpeed * v, 5)
      expect(lip.events).toContainEqual({ type: 'launch', lip: true })
    }
    // Noticeable when fast, small when slow.
    expect(KNOBS.lipBonusPerSpeed * 352).toBeGreaterThan(100)
    expect(KNOBS.lipBonusPerSpeed * 120).toBeLessThan(50)
  })

  it('a tap earlier on the ramp does nothing to the jump and is not remembered', () => {
    for (const tapAt of [course.ramp.start + 1, course.ramp.lip - KNOBS.lipTapLength - 4]) {
      const early = launch(352, tapAt)
      expect(early.vy).toBeCloseTo(launchLift(352, false), 5)
      expect(early.events).toContainEqual({ type: 'launch', lip: false })
    }
  })

  it('a tap after he has left the lip is not a lip tap (and later, only the trick)', () => {
    const s = at(course.ramp.lip - 2, 352)
    while (!s.fromRamp) step(s, course, 1 / 240)
    const vy = s.vy
    expect(tap(s, course)).toEqual([])
    expect(s.vy).toBe(vy)
    while (s.airTime < KNOBS.trickDelay) step(s, course, 1 / 240)
    expect(tap(s, course)).toEqual([{ type: 'trick' }])
  })

  it('hopping before the ramp and passing the lip in the air gets the ordinary launch only', () => {
    const v = 340
    const s = at(course.ramp.start - v * 0.15, v)
    tap(s, course)
    const events = until(s, (st) => st.fromRamp)
    expect(events).toContainEqual({ type: 'launch', lip: false })
    expect(s.vy).toBeLessThanOrEqual(launchLift(s.speed, false) + 1e-6)
  })

  it('the lip tap lets a wall-hit run (303 at the lip) clear the sea', () => {
    const from = { x: course.ramp.start - 5, speed: 303 }
    expect(simulate(course, never, KNOBS, from).outcome).toBe('splash')
    const withLip = simulate(course, (s) => s.mode === 'ski' && s.x >= course.ramp.lip - KNOBS.lipTapLength && s.x < course.ramp.lip, KNOBS, from)
    expect(withLip.outcome).toBe('won')
  })
})

describe('bumps', () => {
  it('a bump hit: he plows through it (no pop), it bursts, he wobbles and keeps 55 % of his speed', () => {
    for (const id of ['O2', 'O5']) {
      const b = bumpById(id)
      const v = b.x > slopeById('S2').start ? 340 : 150
      const s = at(b.x - 120, v, [id])
      s.slow = 99 // hold the test speed on the approach
      const events = until(s, (st) => st.x > b.x + b.width / 2)
      expect(events.find((e) => e.type === 'bump')).toMatchObject({ type: 'bump', id })
      expect(events.some((e) => e.type === 'hop' || e.type === 'splash')).toBe(false)
      expect(s.mode).toBe('ski') // never left the snow
      expect(s.burst).toContain(id)
      expect(s.lastHit).toBe(id)
      expect(s.wobble).toBeGreaterThan(0)
      expect(s.speed).toBeCloseTo(Math.max(KNOBS.minSpeed, v * KNOBS.bumpSpeedKeep), 0)
    }
  })

  it('the hit speed is held for 1.0 s, and is still below the pre-hit speed a moment after', () => {
    const b = bumpById('O5')
    const s = at(b.x - 120, 340, ['O5'])
    until(s, (st) => st.burst.includes('O5'))
    const held = s.speed
    for (let t = 0; t < KNOBS.bumpSlowTime - 0.05; t += 1 / 120) step(s, course, 1 / 120)
    expect(s.speed).toBeCloseTo(held, 5)
    for (let t = 0; t < 0.6; t += 1 / 120) step(s, course, 1 / 120)
    expect(s.speed).toBeGreaterThan(held)
    expect(s.speed).toBeLessThan(340 * 0.75)
  })

  it('never below 60 after a hit', () => {
    const s = at(bumpById('O1').x - 60, 80, ['O1'])
    until(s, (st) => st.burst.includes('O1'))
    expect(s.speed).toBe(KNOBS.minSpeed)
  })

  it('a hop that clears a bump does not burst it and costs no speed', () => {
    const b = bumpById('O5')
    const v = 340
    const s = at(b.x - 300, v, ['O5'])
    while (s.x < b.x - v * (hopSpeed() / KNOBS.gravity)) step(s, course, 1 / 120)
    const speed = s.speed
    tap(s, course)
    const events = until(s, (st) => st.mode === 'ski')
    expect(events.some((e) => e.type === 'bump')).toBe(false)
    expect(s.burst).toEqual([])
    expect(s.passed).toContain('O5')
    expect(s.speed).toBeGreaterThanOrEqual(speed - 1)
  })
})

describe('O7 long bump', () => {
  const o7 = () => bumpById('O7')
  /** Hop at speed v so he is just above it at the start of its hit zone, then ride until he lands. */
  function hopAt(v: number) {
    const b = o7()
    const zone = b.x - b.width / 2 + KNOBS.bumpHitInset
    const s = at(zone - 200, v, ['O7'])
    s.slow = 99 // hold the test speed on the approach
    while (s.x < zone - v * 0.12) step(s, course, 1 / 120)
    tap(s, course) // s.slow stays: the hop keeps exactly speed v
    until(s, (st) => st.mode === 'ski')
    return s
  }

  it('is the same height as a bump, flat on top, with the same rounded ends', () => {
    const b = o7()
    expect(b.height).toBe(KNOBS.bumpHeight)
    expect(bumpTop(b, b.x)).toBe(22)
    expect(bumpTop(b, b.x - 70)).toBe(22)
    expect(bumpTop(b, b.x + b.width / 2)).toBe(0)
  })

  it('a hop at 150 cannot stay above it for its whole length: it bursts', () => {
    expect(hopAt(150).burst).toContain('O7')
  })

  it('a hop at 375 clears it, and lands on S2 before the uphill', () => {
    const s = hopAt(375)
    expect(s.burst).not.toContain('O7')
    expect(s.passed).toContain('O7')
    expect(s.x).toBeLessThan(slopeById('S3').start)
  })

  it('skiing into it without a hop is the same burst and speed cost', () => {
    const b = o7()
    const s = at(b.x - 300, 360, ['O7'])
    const events = until(s, (st) => st.x > b.x + b.width / 2)
    expect(events.filter((e) => e.type === 'bump')).toHaveLength(1)
    expect(s.mode).toBe('ski')
    expect(s.burst).toContain('O7')
    expect(s.speed).toBeLessThan(360 * 0.75)
  })
})

describe('the wall', () => {
  const wall = () => course.walls[0]!
  const before = () => at(wall().x - 150, 300, ['C1'])

  it('running into it stops him against it, and he waits (no bounce, no splash, no going back)', () => {
    const s = before()
    const events = until(s, (st) => st.mode === 'stuck')
    expect(events.map((e) => e.type)).toContain('wall')
    expect(events.some((e) => e.type === 'bump')).toBe(false) // a wall hit is not a snow burst
    expect(s.speed).toBe(0)
    expect(s.x).toBeLessThan(wall().x)
    expect(s.lastHit).toBe('C1')
    const x = s.x
    for (let t = 0; t < 5; t += 1 / 120) expect(step(s, course, 1 / 120)).toEqual([])
    expect([s.mode, s.x]).toEqual(['stuck', x])
  })

  it('a tap is the ordinary hop: he rises over it and continues slowly', () => {
    const s = before()
    until(s, (st) => st.mode === 'stuck')
    const y0 = s.y
    expect(tap(s, course)).toEqual([{ type: 'hop' }])
    expect(tap(s, course)).toEqual([])
    let top = y0
    const airborne = () => (s.mode as string) === 'air'
    while (airborne()) {
      step(s, course, 1 / 120)
      top = Math.max(top, s.y)
    }
    expect(top - y0).toBeCloseTo(KNOBS.hopHeight, 0)
    expect(s.x).toBeGreaterThan(wall().back)
    expect(s.speed).toBeLessThan(KNOBS.wallRestartSpeed * 1.3)
  })

  it('hopping it in time keeps his speed', () => {
    const s = before()
    while (s.x < wall().x - s.speed * (hopSpeed() / KNOBS.gravity)) step(s, course, 1 / 120)
    const speed = s.speed
    tap(s, course)
    const events = until(s, (st) => st.mode === 'ski')
    expect(events.some((e) => e.type === 'wall')).toBe(false)
    expect(s.lastHit).toBeNull()
    expect(s.speed).toBeGreaterThanOrEqual(speed - 1)
  })
})

describe('the sea and the finish', () => {
  it('a clean line (no lip tap) clears the sea and reaches F1', () => {
    const run = simulate(course, cleanLine())
    expect(run.outcome).toBe('won')
    expect(run.hits).toEqual([])
  })

  it('a slow approach (120 at the lip) still launches forward, comes up short and splashes', () => {
    const run = simulate(course, never, KNOBS, { x: course.ramp.start - 5, speed: 120 })
    expect(run.lipSpeed).toBeGreaterThan(0)
    expect(run.outcome).toBe('splash')
  })

  it('a line that is not fast enough at the lip splashes', () => {
    for (const v of [200, 250, 300]) expect(simulate(course, never, KNOBS, { x: course.ramp.start - 5, speed: v }).outcome).toBe('splash')
    const clean = simulate(course, cleanLine()).lipSpeed
    expect(simulate(course, never, KNOBS, { x: course.ramp.start - 5, speed: clean * 0.85 }).outcome).toBe('splash')
  })

  it('a clearing landing comes before the gate, and he skis on through it without braking', () => {
    const s = at(course.ramp.start - 5, simulate(course, cleanLine()).lipSpeed)
    const events = until(s, (st) => st.finished)
    const landedAt = events.findIndex((e) => e.type === 'cleared')
    expect(landedAt).toBeGreaterThanOrEqual(0)
    expect(events.findIndex((e) => e.type === 'won')).toBeGreaterThan(landedAt)
    expect(s.mode).toBe('ski')
    expect(s.speed).toBeGreaterThan(250)
    // He keeps moving past the gate; the finish fires once; taps after it do nothing.
    const x = s.x
    expect(tap(s, course)).toEqual([])
    for (let t = 0; t < 0.5; t += 1 / 120) expect(step(s, course, 1 / 120).some((e) => e.type === 'won')).toBe(false)
    expect(s.x).toBeGreaterThan(x)
  })

  it('only landing on the far ice is not the finish', () => {
    const s = at(course.gap.end + 5, 200)
    const events = until(s, (st) => st.x >= course.gate.x - 1)
    expect(events.some((e) => e.type === 'won')).toBe(false)
    expect(s.finished).toBe(false)
  })

  it('flying through the gate counts', () => {
    const s = at(course.ramp.start - 5, 352)
    let lipped = false
    const events: SkiEvent[] = []
    while (!s.finished && s.time < 10) {
      if (!lipped && s.mode === 'ski' && s.x >= course.ramp.lip - 8) {
        tap(s, course)
        lipped = true
      }
      events.push(...step(s, course, 1 / 120))
    }
    expect(s.finished).toBe(true)
    expect(s.mode).toBe('air') // crossed the gate before landing
    expect(events.some((e) => e.type === 'cleared')).toBe(false)
  })

  it('a splash restarts Level 1 at once and remembers G1; it never reaches the gate', () => {
    const s = startState(course)
    s.x = course.ramp.start - 5
    s.speed = 120
    const types = until(s, (st) => st.tries > 0).map((e) => e.type)
    expect(types).toContain('splash')
    expect(types).not.toContain('won')
    expect(types.indexOf('restart') - types.indexOf('splash')).toBe(1)
    expect([s.x, s.mode, s.speed, s.lastHit, s.tries, s.passed, s.burst]).toEqual([0, 'ski', KNOBS.startSpeed, 'G1', 1, [], []])
  })

  it('a dev test start restarts at that same place', () => {
    const from = { x: course.ramp.start - 30, speed: 110 }
    const s = startState(course, KNOBS, from)
    until(s, (st) => st.tries > 0)
    expect([s.x, s.speed]).toEqual([from.x, from.speed])
  })

  it('taps while splashing do nothing', () => {
    const s = startState(course)
    s.mode = 'splash'
    expect(tap(s, course)).toEqual([])
  })
})

describe('Level 1 lines', () => {
  it('clean clears; hitting O7 only clears; a wall hit (without the lip tap) splashes', () => {
    const clean = simulate(course, cleanLine())
    const hitO7 = simulate(course, hopOnly(allIds().filter((id) => id !== 'O7')))
    const hitWall = simulate(course, hopOnly(allIds().filter((id) => id !== 'C1')))
    const everything = simulate(course, onlyAtWalls())
    expect(clean.outcome).toBe('won')
    expect([hitO7.hits, hitO7.outcome]).toEqual([['O7'], 'won'])
    expect([hitWall.hits, hitWall.outcome]).toEqual([['C1'], 'splash'])
    expect(everything.hits).toEqual(['O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7', 'C1'])
    expect(everything.outcome).toBe('splash')
  })
})

describe('dev labels switch', () => {
  it('is on in dev and off in a production build by default', () => {
    expect(labelsChoice('', true, null)).toEqual({ on: true, store: null })
    expect(labelsChoice('', false, null)).toEqual({ on: false, store: null })
  })

  it('?labels=1 turns them on and remembers; ?labels=0 turns them off and forgets', () => {
    expect(labelsChoice('?labels=1', false, null)).toEqual({ on: true, store: '1' })
    expect(labelsChoice('', false, '1')).toEqual({ on: true, store: null })
    expect(labelsChoice('?labels=0', true, '1')).toEqual({ on: false, store: '0' })
  })

  it('?skiFrom starts just before a labelled thing, including O7 and F1', () => {
    expect(devStart('', course)).toBeUndefined()
    expect(devStart('?skiFrom=S2', course)).toEqual({ x: slopeById('S2').start, speed: 160 })
    expect(devStart('?skiFrom=R1&skiSpeed=120', course)).toEqual({ x: course.ramp.start - 30, speed: 120 })
    expect(devStart('?skiFrom=o5', course)!.x).toBe(bumpById('O5').x - 400)
    expect(devStart('?skiFrom=O7&skiSpeed=375', course)).toEqual({ x: bumpById('O7').x - 400, speed: 375 })
    expect(devStart('?skiFrom=C1', course)!.x).toBe(course.walls[0]!.x - 400)
    const f1 = devStart('?skiFrom=F1&skiSpeed=200', course)!
    expect(f1).toEqual({ x: course.gap.end + 10, speed: 200 })
    expect(simulate(course, never, KNOBS, f1).outcome).toBe('won')
  })
})
