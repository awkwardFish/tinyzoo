import { ANIMALS, type AnimalId } from '../core/types.ts'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const KEY = 'tinyzoo.save.v1'

export interface SaveData {
  v: 1
  stickers: Partial<Record<AnimalId, number>>
  sfx: number
  music: number
  voice: boolean
}

export function defaultSave(): SaveData {
  return { v: 1, stickers: {}, sfx: 0.85, music: 0.32, voice: true }
}

function clamp01(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(1, Math.max(0, value))
}

export function parseSave(raw: string | null): SaveData {
  if (!raw) return defaultSave()
  try {
    const data = JSON.parse(raw) as Partial<SaveData>
    if (!data || data.v !== 1) return defaultSave()
    const base = defaultSave()
    const stickers: SaveData['stickers'] = {}
    if (data.stickers && typeof data.stickers === 'object') {
      for (const id of ANIMALS) {
        const value = data.stickers[id]
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
          stickers[id] = Math.floor(value)
        }
      }
    }
    return {
      v: 1,
      stickers,
      sfx: clamp01(typeof data.sfx === 'number' ? data.sfx : base.sfx, base.sfx),
      music: clamp01(typeof data.music === 'number' ? data.music : base.music, base.music),
      voice: typeof data.voice === 'boolean' ? data.voice : true,
    }
  } catch {
    return defaultSave()
  }
}

export class SaveStore {
  data: SaveData
  private kv: StorageLike

  constructor(kv: StorageLike) {
    this.kv = kv
    this.data = parseSave(this.read())
  }

  private read(): string | null {
    try {
      return this.kv.getItem(KEY)
    } catch {
      return null
    }
  }

  private persist() {
    try {
      this.kv.setItem(KEY, JSON.stringify(this.data))
    } catch {
      /* Private mode and blocked storage still let the session play. */
    }
  }

  award(id: AnimalId) {
    this.data.stickers[id] = (this.data.stickers[id] ?? 0) + 1
    this.persist()
  }

  /** Up to three stars shown on the map. Extra play-throughs still count. */
  stars(id: AnimalId): number {
    return Math.min(3, this.data.stickers[id] ?? 0)
  }

  setAudio(sfx: number, music: number) {
    this.data.sfx = clamp01(sfx, this.data.sfx)
    this.data.music = clamp01(music, this.data.music)
    this.persist()
  }

  setVoice(on: boolean) {
    this.data.voice = on
    this.persist()
  }
}

export function memoryStorage(): StorageLike {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

export function browserStorage(): StorageLike {
  try {
    return window.localStorage
  } catch {
    return memoryStorage()
  }
}
