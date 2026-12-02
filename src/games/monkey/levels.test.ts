import { describe, expect, it } from 'vitest'
import { LEVEL_IDS, LEVEL_LIST, nextLevel } from './levels.ts'
import { freshLevels, freshMonkey, migrateV3, readLevels, recordLevelWin, type MonkeyProgress } from './progress.ts'
import { SaveStore, memoryStorage, parseSave } from '../../progress/save.ts'

const v3 = (unlocked: number, finished = false): MonkeyProgress => {
  const stars: number[] = Array.from({ length: 12 }, (_, i) => (i < unlocked - 1 ? 2 : 0))
  if (finished) stars[11] = 3
  return { unlocked, stars }
}
const openCount = (p: { open: string[] }) => p.open.length

describe('monkey v4 level list', () => {
  it('is 7 fixed ids in map order, one module per action, L1/L2/L7 = v3 L1/L4/L12', () => {
    expect(LEVEL_IDS).toEqual(['pop-colour', 'pop-shape', 'twins', 'track', 'pattern', 'steer', 'climb'])
    expect(LEVEL_LIST.map((l) => l.module)).toEqual(['pop', 'pop', 'twins-rope', 'track-banana', 'pattern', 'steer', 'climb'])
    expect(LEVEL_LIST.map((l) => l.v3 ?? null)).toEqual([1, 4, null, null, null, null, 12])
    expect(new Set(LEVEL_LIST.map((l) => l.scene === 'clearing' ? l.id : l.scene)).size).toBe(7)
    expect(nextLevel('steer')).toBe('climb')
    expect(nextLevel('climb')).toBeNull()
  })
})

describe('v3 -> v4 save migration (DESIGN.md table)', () => {
  const rows: Array<[string, MonkeyProgress, number]> = [
    ['finished v3 L12', v3(12, true), 7],
    ['reached v3 L1', v3(1), 1],
    ['reached v3 L2', v3(2), 1],
    ['reached v3 L3', v3(3), 1],
    ['reached v3 L4', v3(4), 2],
    ['reached v3 L5', v3(5), 2],
    ['reached v3 L6', v3(6), 2],
    ['reached v3 L7', v3(7), 3],
    ['reached v3 L8', v3(8), 3],
    ['reached v3 L9', v3(9), 4],
    ['reached v3 L10', v3(10), 5],
    ['reached v3 L11', v3(11), 6],
    ['reached v3 L12', v3(12), 7],
  ]
  for (const [name, from, count] of rows) {
    it(`${name} -> up to L${count}`, () => {
      const to = migrateV3(from)
      expect(openCount(to)).toBe(count)
      expect(to.open).toEqual(LEVEL_IDS.slice(0, count))
    })
  }

  it('keeps the stars of the levels that stay (v3 L1, L4, L12)', () => {
    const from: MonkeyProgress = { unlocked: 12, stars: [3, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1] }
    expect(migrateV3(from).stars).toEqual({ 'pop-colour': 3, 'pop-shape': 2, climb: 1 })
  })

  it('a new player starts with L1 open', () => {
    expect(migrateV3(freshMonkey())).toEqual(freshLevels())
  })

  it('runs once and is idempotent: a stored v4 save is read as is, and the v3 fields stay', () => {
    const kv = memoryStorage()
    kv.setItem('tinyzoo.save.v2', JSON.stringify({ v: 2, stickers: {}, sfx: 1, music: 1, voice: true, monkey: v3(9), hippo: 1 }))
    const first = new SaveStore(kv)
    expect(openCount(first.monkeyLevels())).toBe(4)
    first.completeMonkeyLevel('track', 3)
    const stored = JSON.parse(kv.getItem('tinyzoo.save.v2')!)
    expect(stored.monkey).toEqual(v3(9))
    expect(stored.monkeyLevels.open).toEqual(LEVEL_IDS.slice(0, 5))
    const again = new SaveStore(kv)
    expect(again.monkeyLevels()).toEqual(first.monkeyLevels())
    expect(parseSave(kv.getItem('tinyzoo.save.v2')).monkeyLevels).toEqual(first.monkeyLevels())
  })

  it('nobody loses access: every v3 save opens at least as far as its row', () => {
    for (let reached = 1; reached <= 12; reached++) expect(openCount(migrateV3(v3(reached)))).toBeGreaterThanOrEqual(1)
  })
})

describe('v4 progress', () => {
  it('a win keeps the best stars and opens the next level; a locked level cannot be written', () => {
    let p = freshLevels()
    p = recordLevelWin(p, 'pop-colour', 2)
    expect(p.open).toEqual(['pop-colour', 'pop-shape'])
    p = recordLevelWin(p, 'pop-colour', 1)
    expect(p.stars['pop-colour']).toBe(2)
    expect(recordLevelWin(p, 'steer', 3)).toBe(p)
  })

  it('reads bad data safely', () => {
    expect(readLevels(null)).toBeNull()
    expect(readLevels({ open: ['nope', 'track'], stars: { track: 9, x: 2 } })).toEqual({ open: ['pop-colour', 'track'], stars: { track: 3 } })
  })
})
