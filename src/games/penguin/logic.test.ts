import { describe, expect, it } from 'vitest'
import { buildCourse, level1, orderStrip, type LevelDef } from './course.ts'
import { KNOBS } from './knobs.ts'
import { devStart, labelsChoice } from './dev.ts'
import { cleanLine, hopSpeed, simulate, startState, step, tap, type SkiState } from './logic.ts'

const course = buildCourse(level1())
const never = () => false

/** Small seeded random, so the "taps whenever" runs are the same every time. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function ride(s: SkiState, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 120) step(s, course, 1 / 120)
}

/** Speed after skiing a long way on one slope kind (no bumps in the way). */
function cruise(kind: 'gentle' | 'steeper') {
  const c = buildCourse({ level: 0, slopes: [{ id: 'S1', kind, length: 20000 }], objects: [{ id: 'R1', type: 'ramp', on: 'S1', at: 'end' }, { id: 'G1', type: 'gap', on: 'S1', at: 'end', length: 100 }] })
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

const flat = buildCourse({ level: 0, slopes: [{ id: 'S1', kind: 'flat', length: 4000 }], objects: [{ id: 'R1', type: 'ramp', on: 'S1', at: 'end' }, { id: 'G1', type: 'gap', on: 'S1', at: 'end', length: 100 }] })

describe('level 1 shape', () => {
  it('has the ten labelled pieces in order: S1 O1 O2 O3 S2 O4 O5 O6 R1 G1', () => {
    expect(orderStrip(course)).toBe('S1 O1 O2 O3 S2 O4 O5 O6 R1 G1')
    expect(course.labels.map((l) => l.text)).toEqual(['S1', 'O1 bump', 'O2 bump', 'O3 bump', 'S2', 'O4 bump', 'O5 bump', 'O6 bump', 'R1', 'G1'])
  })

  it('has six ordinary snow bumps, three on gentle S1 and three on steeper S2, and nothing else', () => {
    const def = level1()
    expect(def.slopes.map((s) => [s.id, s.kind])).toEqual([
      ['S1', 'gentle'],
      ['S2', 'steeper'],
    ])
    const obstacles = def.objects.filter((o) => o.type === 'obstacle')
    expect(obstacles).toHaveLength(6)
    expect(obstacles.every((o) => o.type === 'obstacle' && o.kind === 'bump')).toBe(true)
    expect(def.objects.every((o) => o.type !== 'shelf' && o.type !== 'wind')).toBe(true)
    const [s1, s2] = course.slopes
    expect(course.bumps.filter((b) => b.x < s1!.end).map((b) => b.id)).toEqual(['O1', 'O2', 'O3'])
    expect(course.bumps.filter((b) => b.x > s2!.start).map((b) => b.id)).toEqual(['O4', 'O5', 'O6'])
  })

  it('keeps the ramp and gap as separate objects at the end of S2, with far ice after', () => {
    expect(course.ramp.lip).toBe(course.slopes[1]!.end)
    expect(course.gap.start).toBe(course.ramp.lip)
    expect(course.gap.end - course.gap.start).toBe(KNOBS.gapLength)
    expect(course.ground((course.gap.start + course.gap.end) / 2)).toBeNull()
    expect(course.ground(course.gap.end + 10)).toBeCloseTo(course.iceTop, 1)
    expect(course.end).toBeGreaterThan(course.gap.end)
  })

  it('moving one object never moves the others or the slope (stable ids)', () => {
    const moved: LevelDef = level1()
    moved.objects = moved.objects.map((o) => (o.id === 'O2' ? { ...o, at: 400 } : o))
    const other = buildCourse(moved)
    expect(other.bumps.find((b) => b.id === 'O2')!.x).not.toBe(course.bumps[1]!.x)
    for (const id of ['O1', 'O3', 'O4', 'O5', 'O6']) expect(other.bumps.find((b) => b.id === id)).toEqual(course.bumps.find((b) => b.id === id))
    expect(other.ramp).toEqual(course.ramp)
    expect(other.gap).toEqual(course.gap)
    expect(other.slopes).toEqual(course.slopes)
    expect(orderStrip(other)).toBe('S1 O1 O2 O3 S2 O4 O5 O6 R1 G1')
  })

  it('a bump comes about every 1.5–2.5 s at that slope speed, with no long empty stretch', () => {
    // Ride the course without bumps in the way and note when he reaches each bump and the ramp.
    const s = startState(course)
    s.passed = course.bumps.map((b) => b.id)
    const marks = [...course.bumps.map((b) => b.x), course.ramp.start]
    const times: number[] = []
    while (times.length < marks.length) {
      step(s, course, 1 / 120)
      while (times.length < marks.length && s.x >= marks[times.length]!) times.push(s.time)
    }
    const between = times.slice(1).map((t, i) => t - times[i]!)
    for (const d of between.slice(0, 5)) {
      expect(d).toBeGreaterThan(1.5)
      expect(d).toBeLessThan(2.5)
    }
    expect(times[0]).toBeLessThan(2.5) // start to O1
    expect(between[5]).toBeLessThan(2.5) // O6 to the ramp: a short downhill run-in to recover
  })

  it('goes downhill all the way to the ramp, steeper on S2', () => {
    const s1 = course.slopes[0]!
    const s2 = course.slopes[1]!
    const drop1 = (course.base(s1.start + 100) - course.base(s1.end - 100)) / (s1.end - s1.start - 200)
    const drop2 = (course.base(s2.start + 100) - course.base(s2.end - 200)) / (s2.end - s2.start - 300)
    expect(drop1).toBeGreaterThan(0)
    expect(drop2).toBeGreaterThan(drop1 * 4)
  })
})

describe('the ride', () => {
  it('the steeper slope cruises about 2.5x faster than the gentle one', () => {
    expect(cruise('steeper') / cruise('gentle')).toBeGreaterThan(2.3)
    expect(cruise('steeper') / cruise('gentle')).toBeLessThan(2.7)
  })

  it('reaches most of the steeper speed within about a second of the hill steepening', () => {
    const s = startState(course, KNOBS, { x: course.slopes[1]!.start - 30, speed: cruise('gentle') })
    s.passed = course.bumps.map((b) => b.id)
    for (let t = 0; t < 1.1; t += 1 / 120) step(s, course, 1 / 120)
    expect(s.speed).toBeGreaterThan(cruise('steeper') * 0.75)
  })

  it('a clean line (hop every bump, no lip tap) clears', () => {
    const run = simulate(course, cleanLine())
    expect(run.outcome).toBe('won')
    expect(run.hits).toEqual([])
  })

  it('still clears when he never taps (all six bumps hit)', () => {
    const run = simulate(course, never)
    expect(run.hits).toEqual(['O1', 'O2', 'O3', 'O4', 'O5', 'O6'])
    expect(run.outcome).toBe('won')
  })

  it('almost always clears when a child taps whenever', () => {
    let wins = 0
    const runs = 300
    for (let seed = 1; seed <= runs; seed++) {
      const random = rng(seed)
      const rate = 0.2 + random() * 3 // taps per second
      const run = simulate(course, () => random() < rate / 120)
      if (run.outcome === 'won') wins++
    }
    expect(wins / runs).toBeGreaterThanOrEqual(0.97)
  })

  it('never slides backwards and never stops on the course', () => {
    for (const policy of [never, cleanLine()]) {
      const run = simulate(course, policy)
      expect(run.maxBackStep).toBeLessThanOrEqual(0)
      expect(run.minSpeed).toBeGreaterThanOrEqual(KNOBS.minSpeed)
    }
  })

  it('a deliberately slow ramp approach still launches forward, comes up short and splashes', () => {
    const run = simulate(course, never, KNOBS, { x: course.ramp.start - 5, speed: 120 })
    expect(run.outcome).toBe('splash')
    expect(run.lipSpeed).toBeGreaterThan(0)
  })

  it('the speed he has at the ramp on a normal run clears with room to spare', () => {
    const run = simulate(course, never)
    const slow = simulate(course, never, KNOBS, { x: course.ramp.start - 5, speed: run.lipSpeed * 0.7 })
    expect(slow.outcome).toBe('won')
  })
})

describe('taps', () => {
  it('one tap is a hop of the same height at any speed; speed only changes the distance', () => {
    const hop = (speed: number) => {
      const s = startState(flat, KNOBS, { x: 200, speed })
      const x0 = s.x
      tap(s, flat)
      return { ...flight(s, flat), distance: s.x - x0 }
    }
    const slow = hop(150)
    const fast = hop(375)
    expect(slow.peak).toBeCloseTo(KNOBS.hopHeight, 0)
    expect(fast.peak).toBeCloseTo(slow.peak, 0)
    expect(fast.distance).toBeGreaterThan(slow.distance * 2.3)
    expect(KNOBS.hopHeight).toBeGreaterThan(KNOBS.bumpHeight * 3)
  })

  it('a hop hangs about a second', () => {
    const s = startState(flat, KNOBS, { x: 200, speed: 150 })
    tap(s, flat)
    const { air } = flight(s, flat)
    expect(air).toBeGreaterThan(0.9)
    expect(air).toBeLessThan(1.15)
  })

  it('the ramp jump hangs longer and goes higher than a hop', () => {
    const run = simulate(course, never)
    const hopper = startState(flat, KNOBS, { x: 200, speed: run.lipSpeed })
    tap(hopper, flat)
    const hop = flight(hopper)
    const s = startState(course, KNOBS, { x: course.ramp.lip - 2, speed: run.lipSpeed })
    while (!s.fromRamp) step(s, course, 1 / 240)
    const ramp = flight(s)
    expect(ramp.air).toBeGreaterThan(hop.air * 1.3)
    expect(ramp.peak).toBeGreaterThan(hop.peak * 1.4)
  })

  it('a double tap on the ground is one jump, not a higher jump and not a trick', () => {
    const s = startState(course, KNOBS, { x: 300, speed: 200 })
    expect(tap(s, course)).toEqual([{ type: 'hop' }])
    step(s, course, 1 / 60)
    expect(tap(s, course)).toEqual([])
    expect(s.vy).toBeLessThanOrEqual(hopSpeed())
    expect(s.trick).toBe(-1)
  })

  it('a second tap once clearly in the air is a trick, and never changes the landing', () => {
    const s = startState(course, KNOBS, { x: 300, speed: 200 })
    const twin = startState(course, KNOBS, { x: 300, speed: 200 })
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
    expect(s.x).toBe(twin.x)
    expect(s.y).toBe(twin.y)
    expect(s.speed).toBe(twin.speed)
  })

  it('tricks off the ramp never change whether he clears the gap', () => {
    const plain = simulate(course, never, KNOBS, { x: course.ramp.start - 5, speed: 300 })
    const tricky = simulate(course, (s) => s.mode === 'air' && s.fromRamp && s.airTime > KNOBS.trickDelay, KNOBS, { x: course.ramp.start - 5, speed: 300 })
    expect(tricky.outcome).toBe(plain.outcome)
    expect(tricky.landX).toBe(plain.landX)
  })

  it('a tap right at the lip adds extra air; an early tap on the ramp does not lift him off', () => {
    const launch = (tapAt: number | null) => {
      const s = startState(course, KNOBS, { x: course.ramp.start - 5, speed: 250 })
      let vy = 0
      while (s.mode !== 'air' || !s.fromRamp) {
        if (tapAt !== null && s.x >= tapAt && s.rampTapAt < 0 && s.mode === 'ski') tap(s, course)
        step(s, course, 1 / 120)
        expect(s.mode === 'air' && !s.fromRamp).toBe(false)
        vy = s.vy
      }
      return vy
    }
    const plain = launch(null)
    const lipTap = launch(course.ramp.lip - 250 * 0.05)
    const early = launch(course.ramp.start + 1)
    expect(lipTap).toBeGreaterThan(plain + KNOBS.lipBonusLift * 0.9)
    expect(early).toBeCloseTo(plain, 5)
  })

  it('a tap just after leaving the lip also counts as the lip tap', () => {
    const s = startState(course, KNOBS, { x: course.ramp.lip - 2, speed: 250 })
    while (!s.fromRamp) step(s, course, 1 / 120)
    const before = s.vy
    expect(tap(s, course)).toEqual([{ type: 'lip' }])
    expect(s.vy).toBeCloseTo(before + KNOBS.lipBonusLift, 5)
  })
})

describe('bumps and the gap', () => {
  it('a bump hit is a pop, a wobble and a real speed drop, never a fail', () => {
    for (const b of [course.bumps[1]!, course.bumps[4]!]) {
      const onSteep = b.x > course.slopes[1]!.start
      const before = cruise(onSteep ? 'steeper' : 'gentle')
      const s = startState(course, KNOBS, { x: b.x - 120, speed: before })
      s.passed = course.bumps.filter((o) => o.id !== b.id).map((o) => o.id)
      const events: string[] = []
      let popped = 0
      while (s.x < b.x) for (const e of step(s, course, 1 / 120)) events.push(e.type)
      expect(events).toContain('bump')
      expect(events).not.toContain('splash')
      expect(s.mode).toBe('air')
      while (s.mode === 'air') {
        step(s, course, 1 / 120)
        popped = Math.max(popped, s.y - course.base(s.x))
      }
      expect(popped).toBeGreaterThan(KNOBS.bumpPopHeight * 0.8)
      expect(s.lastHit).toBe(b.id)
      // A moment after landing he is still clearly slower than before the hit.
      for (let t = 0; t < 0.6; t += 1 / 120) step(s, course, 1 / 120)
      expect(s.speed).toBeLessThan(before * 0.75)
    }
  })

  it('hopping a bump costs no speed', () => {
    const b = course.bumps[4]!
    const v = cruise('steeper')
    const s = startState(course, KNOBS, { x: b.x - 300, speed: v })
    s.passed = course.bumps.filter((o) => o.id !== b.id).map((o) => o.id)
    while (s.x < b.x - v * 0.5) step(s, course, 1 / 120)
    tap(s, course)
    const speed = s.speed
    while (s.mode === 'air') step(s, course, 1 / 120)
    expect(s.passed).toContain(b.id)
    expect(s.lastHit).toBeNull()
    expect(s.speed).toBeGreaterThanOrEqual(speed - 1)
  })

  it('a splash restarts level 1 at once, and remembers G1 as the last thing', () => {
    const s = startState(course)
    s.x = course.ramp.start - 5
    s.speed = 110
    const events: string[] = []
    for (let i = 0; i < 1200 && !events.includes('restart'); i++) for (const e of step(s, course, 1 / 120)) events.push(e.type)
    expect(events).toContain('splash')
    expect(events).toContain('restart')
    expect(events.indexOf('restart') - events.indexOf('splash')).toBe(1)
    expect(s.x).toBe(0)
    expect(s.mode).toBe('ski')
    expect(s.speed).toBe(KNOBS.startSpeed)
    expect(s.lastHit).toBe('G1')
    expect(s.tries).toBe(1)
    expect(s.passed).toEqual([])
  })

  it('a dev test start restarts at that same place', () => {
    const from = { x: course.ramp.start - 30, speed: 110 }
    const s = startState(course, KNOBS, from)
    for (let i = 0; i < 1200 && s.tries === 0; i++) step(s, course, 1 / 120)
    expect(s.x).toBe(from.x)
    expect(s.speed).toBe(from.speed)
  })

  it('after clearing he glides to a stop on the far ice, then the win fires once', () => {
    const s = startState(course, KNOBS, { x: course.ramp.start - 5, speed: 375 })
    const events: string[] = []
    for (let i = 0; i < 2400; i++) for (const e of step(s, course, 1 / 120)) events.push(e.type)
    expect(events.filter((e) => e === 'cleared')).toHaveLength(1)
    expect(events.filter((e) => e === 'won')).toHaveLength(1)
    expect(s.x).toBeGreaterThan(course.gap.end)
    expect(s.x).toBeLessThan(course.end)
    expect(tap(s, course)).toEqual([])
  })

  it('taps while splashing or after the finish do nothing', () => {
    const s = startState(course)
    s.mode = 'splash'
    expect(tap(s, course)).toEqual([])
    ride(s, 0.1)
    expect(s.mode).toBe('splash')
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

  it('?skiFrom starts just before a labelled thing', () => {
    expect(devStart('', course)).toBeUndefined()
    expect(devStart('?skiFrom=S2', course)).toEqual({ x: course.slopes[1]!.start, speed: 160 })
    expect(devStart('?skiFrom=R1&skiSpeed=120', course)).toEqual({ x: course.ramp.start - 30, speed: 120 })
    expect(devStart('?skiFrom=o5', course)!.x).toBe(course.bumps[4]!.x - 400)
  })
})
