import { ANIMALS, type AnimalId } from '../core/types.ts'
import type { LevelId } from '../games/monkey/levels.ts'
import { freshMonkey, migrateV3, normalizeMonkey, readLevels, recordLevelWin, recordWin, type MonkeyLevels, type MonkeyProgress } from '../games/monkey/progress.ts'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const KEY = 'tinyzoo.save.v2'
const LEGACY_KEY = 'tinyzoo.save.v1'

export interface SaveData {
  v: 2
  stickers: Partial<Record<AnimalId, number>>
  sfx: number
  music: number
  voice: boolean
  /** v3 balloon progress (levels 1–12). Kept readable and never deleted; v4 reads it once to migrate. */
  monkey: MonkeyProgress
  /** v4 balloon progress, keyed by level id (games/monkey/levels.ts). */
  monkeyLevels: MonkeyLevels
  /** Hippo Toy Slide: the tray to play next (1–15). */
  hippo: number
}

export function defaultSave(): SaveData {
  return { v: 2, stickers: {}, sfx: 0.85, music: 0.32, voice: true, monkey: freshMonkey(), monkeyLevels: migrateV3(freshMonkey()), hippo: 1 }
}

function clamp01(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(1, Math.max(0, value))
}

function readStickers(value: unknown): SaveData['stickers'] {
  const stickers: SaveData['stickers'] = {}
  if (!value || typeof value !== 'object') return stickers
  const raw = value as Partial<Record<AnimalId, unknown>>
  for (const id of ANIMALS) {
    const count = raw[id]
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) stickers[id] = Math.floor(count)
  }
  return stickers
}

/** Hippo trays run 1–15; anything else starts at the first tray. */
/** How many hippo trays there are (games/hippo-blockout/levels.json). */
export const HIPPO_TRAYS = 15

export function readTray(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1
  return Math.min(HIPPO_TRAYS, Math.max(1, Math.floor(value)))
}

export function parseSave(raw: string | null): SaveData {
  if (!raw) return defaultSave()
  try {
    const data = JSON.parse(raw) as {
      v?: number
      stickers?: unknown
      sfx?: unknown
      music?: unknown
      voice?: unknown
      monkey?: unknown
      monkeyLevels?: unknown
      hippo?: unknown
    } | null
    if (!data || (data.v !== 1 && data.v !== 2)) return defaultSave()
    const base = defaultSave()
    const monkey = data.v === 2 ? normalizeMonkey(data.monkey) : freshMonkey()
    return {
      v: 2,
      stickers: readStickers(data.stickers),
      sfx: clamp01(typeof data.sfx === 'number' ? data.sfx : base.sfx, base.sfx),
      music: clamp01(typeof data.music === 'number' ? data.music : base.music, base.music),
      voice: typeof data.voice === 'boolean' ? data.voice : true,
      monkey,
      // One-time, idempotent: a save without v4 progress migrates from v3; once stored it is read as is.
      monkeyLevels: readLevels(data.monkeyLevels) ?? migrateV3(monkey),
      hippo: readTray(data.hippo),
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
    const raw = this.read()
    this.data = parseSave(raw)
    const next = JSON.stringify(this.data)
    if (raw !== next) this.persist()
  }

  private read(): string | null {
    try {
      return this.kv.getItem(KEY) ?? this.kv.getItem(LEGACY_KEY)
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

  monkeyProgress(): MonkeyProgress {
    return this.data.monkey
  }

  /** Clear stickers and balloon levels. Sound settings stay. */
  resetProgress() {
    this.data.stickers = {}
    this.data.monkey = freshMonkey()
    this.data.monkeyLevels = migrateV3(freshMonkey())
    this.data.hippo = 1
    this.persist()
  }

  /** Remember which hippo tray comes next. */
  setHippoTray(tray: number) {
    this.data.hippo = readTray(tray)
    this.persist()
  }

  monkeyLevels(): MonkeyLevels {
    return this.data.monkeyLevels
  }

  /** v4: keep the best stars on this level and open the next one in the map order. */
  completeMonkeyLevel(id: LevelId, stars: number): MonkeyLevels {
    this.data.monkeyLevels = recordLevelWin(this.data.monkeyLevels, id, stars)
    this.persist()
    return this.data.monkeyLevels
  }

  /** Keep the best stars and unlock the next balloon level. */
  completeMonkey(level: number, stars: number): MonkeyProgress {
    this.data.monkey = recordWin(this.data.monkey, level, stars)
    this.persist()
    return this.data.monkey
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
