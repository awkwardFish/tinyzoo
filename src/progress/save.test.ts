import { describe, expect, it } from 'vitest'
import { defaultSave, memoryStorage, parseSave, SaveStore } from './save.ts'

describe('progress', () => {
  it('starts with empty stickers and gentle volumes', () => {
    const save = new SaveStore(memoryStorage())
    expect(save.data.stickers).toEqual({})
    expect(save.stars('elephant')).toBe(0)
    expect(save.data.voice).toBe(true)
    expect(save.data.sfx).toBeGreaterThan(0)
  })

  it('awards stickers, caps the stars on the map, and reloads', () => {
    const kv = memoryStorage()
    const save = new SaveStore(kv)
    save.award('monkey')
    save.award('monkey')
    save.award('monkey')
    save.award('monkey')
    expect(save.data.stickers.monkey).toBe(4)
    expect(save.stars('monkey')).toBe(3)
    const again = new SaveStore(kv)
    expect(again.data.stickers.monkey).toBe(4)
    expect(again.stars('elephant')).toBe(0)
  })

  it('clamps volumes and recovers from bad data', () => {
    const save = new SaveStore(memoryStorage())
    save.setAudio(4, -2)
    expect(save.data.sfx).toBe(1)
    expect(save.data.music).toBe(0)
    save.setVoice(false)
    expect(save.data.voice).toBe(false)
    expect(parseSave('not json')).toEqual(defaultSave())
    expect(parseSave(JSON.stringify({ v: 2 }))).toEqual(defaultSave())
    const parsed = parseSave(JSON.stringify({ v: 1, sfx: 9, music: Number.NaN, voice: 'yes', stickers: { lion: 2, nope: 4 } }))
    expect(parsed.sfx).toBe(1)
    expect(parsed.music).toBe(defaultSave().music)
    expect(parsed.voice).toBe(true)
    expect(parsed.stickers).toEqual({ lion: 2 })
    expect(parsed.v).toBe(2)
    expect(parsed.monkey.unlocked).toBe(1)
  })

  it('migrates the v1 save and keeps balloon levels', () => {
    const kv = memoryStorage()
    kv.setItem('tinyzoo.save.v1', JSON.stringify({ v: 1, stickers: { elephant: 2 }, sfx: 0.4, music: 0.2, voice: false }))
    const save = new SaveStore(kv)
    expect(save.data.v).toBe(2)
    expect(save.data.stickers.elephant).toBe(2)
    expect(save.data.voice).toBe(false)
    expect(save.monkeyProgress().unlocked).toBe(1)
    expect(save.completeMonkey(1, 2).unlocked).toBe(2)
    expect(save.completeMonkey(1, 1).stars[0]).toBe(2)
    expect(save.completeMonkey(1, 3).stars[0]).toBe(3)
    const again = new SaveStore(kv)
    expect(again.monkeyProgress()).toEqual(save.monkeyProgress())
    expect(again.completeMonkey(5, 3).unlocked).toBe(2)
    expect(again.data.stickers.elephant).toBe(2)
    again.award('monkey')
    again.resetProgress()
    expect(again.monkeyProgress().unlocked).toBe(1)
    expect(again.monkeyProgress().stars.every((score) => score === 0)).toBe(true)
    expect(again.data.stickers).toEqual({})
    expect(again.data.voice).toBe(false)
    expect(new SaveStore(kv).monkeyProgress().unlocked).toBe(1)
  })

  it('keeps an old six-level save and grows the star list to twelve', () => {
    const kv = memoryStorage()
    kv.setItem(
      'tinyzoo.save.v2',
      JSON.stringify({
        v: 2,
        stickers: { monkey: 1 },
        sfx: 0.5,
        music: 0.2,
        voice: true,
        monkey: { unlocked: 4, stars: [3, 2, 1, 0, 0, 0] },
      }),
    )
    const save = new SaveStore(kv)
    expect(save.monkeyProgress().unlocked).toBe(4)
    expect(save.monkeyProgress().stars).toEqual([3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    const stored = JSON.parse(kv.getItem('tinyzoo.save.v2') ?? '{}') as {
      monkey: { stars: number[]; unlocked: number }
      stickers: { monkey?: number }
    }
    expect(stored.monkey.stars).toHaveLength(12)
    expect(stored.monkey.unlocked).toBe(4)
    expect(stored.stickers).toEqual({ monkey: 1 })
  })

  it('remembers the next hippo tray and clamps junk to 1–12', () => {
    const kv = memoryStorage()
    const save = new SaveStore(kv)
    expect(save.data.hippo).toBe(1)
    save.setHippoTray(7)
    expect(new SaveStore(kv).data.hippo).toBe(7)
    expect(parseSave(JSON.stringify({ ...defaultSave(), hippo: 99 })).hippo).toBe(12)
    expect(parseSave(JSON.stringify({ ...defaultSave(), hippo: 'x' })).hippo).toBe(1)
  })
})
