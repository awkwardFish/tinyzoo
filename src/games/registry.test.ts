import { describe, expect, it } from 'vitest'
import { ANIMALS } from '../core/types.ts'
import { LINES } from '../audio/lines.ts'
import { GAMES } from './registry.ts'

describe('game registry', () => {
  it('lists every animal exactly once', () => {
    expect(Object.keys(GAMES).sort()).toEqual([...ANIMALS].sort())
  })

  it('opens elephant, penguin, monkey and hippo and leaves the rest asleep', () => {
    const awake = ANIMALS.filter((id) => GAMES[id].available)
    expect(awake).toEqual(['elephant', 'penguin', 'monkey', 'hippo'])
    for (const id of awake) {
      expect(typeof GAMES[id].create).toBe('function')
      expect(LINES[GAMES[id].intro].length).toBeGreaterThan(0)
      expect(LINES[GAMES[id].hint].length).toBeGreaterThan(0)
      expect(LINES[GAMES[id].win].length).toBeGreaterThan(0)
    }
    for (const id of ANIMALS) {
      if (!GAMES[id].available) expect(GAMES[id].create).toBeUndefined()
    }
  })
})
