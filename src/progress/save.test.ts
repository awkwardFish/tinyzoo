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
  })
})
