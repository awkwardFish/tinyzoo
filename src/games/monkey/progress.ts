import { LEVEL_COUNT } from './logic.ts'
import { LEVEL_IDS, isLevelId, nextLevel, type LevelId } from './levels.ts'

/** Saved balloon progress. Level 1 is always open. Stars are the best score. */
export interface MonkeyProgress {
  unlocked: number
  stars: number[]
}

export function freshMonkey(): MonkeyProgress {
  return { unlocked: 1, stars: Array.from({ length: LEVEL_COUNT }, () => 0) }
}

export function normalizeMonkey(value: unknown): MonkeyProgress {
  const base = freshMonkey()
  if (!value || typeof value !== 'object') return base
  const raw = value as { unlocked?: unknown; stars?: unknown }
  const unlockedRaw = typeof raw.unlocked === 'number' ? Math.floor(raw.unlocked) : 1
  const unlocked = Math.min(LEVEL_COUNT, Math.max(1, Number.isFinite(unlockedRaw) ? unlockedRaw : 1))
  const stars = base.stars.slice()
  if (Array.isArray(raw.stars)) {
    for (let i = 0; i < LEVEL_COUNT; i++) {
      const score = raw.stars[i]
      if (typeof score === 'number' && Number.isFinite(score)) {
        stars[i] = Math.min(3, Math.max(0, Math.floor(score)))
      }
    }
  }
  return { unlocked, stars }
}

/**
 * Record a finished level. Best stars are kept, the next level unlocks,
 * and a locked level cannot be written.
 */
export function recordWin(progress: MonkeyProgress, level: number, stars: number): MonkeyProgress {
  const current = normalizeMonkey(progress)
  if (level < 1 || level > LEVEL_COUNT || level > current.unlocked) return current
  const nextStars = current.stars.slice()
  const earned = Math.min(3, Math.max(1, Math.floor(stars)))
  nextStars[level - 1] = Math.max(nextStars[level - 1] ?? 0, earned)
  return {
    unlocked: Math.max(current.unlocked, Math.min(LEVEL_COUNT, level + 1)),
    stars: nextStars,
  }
}

// ---------- v4 (Phase 1): progress keyed by level id ----------


/** v4 balloon progress: the levels that are open and the best stars, keyed by level id. */
export interface MonkeyLevels {
  open: LevelId[]
  stars: Partial<Record<LevelId, number>>
}

export function freshLevels(): MonkeyLevels {
  return { open: [LEVEL_IDS[0]!], stars: {} }
}

/**
 * The one-time move from v3 progress (games/monkey-balloons/redesign-v4/DESIGN.md table). Nobody loses
 * access: finished v3 L12 opens all 7; otherwise the furthest v3 level reached opens up to its row.
 * v3 L1, L4 and L12 keep their stars on pop-colour, pop-shape and climb (they are the same levels).
 */
export function migrateV3(v3: MonkeyProgress): MonkeyLevels {
  const p = normalizeMonkey(v3)
  const finished = (p.stars[11] ?? 0) > 0
  const reached = p.unlocked
  const count = finished ? 7 : reached >= 12 ? 7 : reached >= 11 ? 6 : reached >= 10 ? 5 : reached >= 9 ? 4 : reached >= 7 ? 3 : reached >= 4 ? 2 : 1
  const stars: MonkeyLevels['stars'] = {}
  for (const [id, index] of [
    ['pop-colour', 0],
    ['pop-shape', 3],
    ['climb', 11],
  ] as Array<[LevelId, number]>) {
    const score = p.stars[index] ?? 0
    if (score > 0) stars[id] = score
  }
  return { open: LEVEL_IDS.slice(0, count), stars }
}

/** Read stored v4 progress, or null when there is none (then the caller migrates from v3). */
export function readLevels(value: unknown): MonkeyLevels | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as { open?: unknown; stars?: unknown }
  if (!Array.isArray(raw.open)) return null
  const open = LEVEL_IDS.filter((id) => (raw.open as unknown[]).includes(id))
  if (!open.includes(LEVEL_IDS[0]!)) open.unshift(LEVEL_IDS[0]!)
  const stars: MonkeyLevels['stars'] = {}
  if (raw.stars && typeof raw.stars === 'object') {
    for (const [id, score] of Object.entries(raw.stars as Record<string, unknown>)) {
      if (isLevelId(id) && typeof score === 'number' && Number.isFinite(score) && score > 0) stars[id] = Math.min(3, Math.floor(score))
    }
  }
  return { open, stars }
}

/** A finished level keeps its best stars and opens the next one. A locked level cannot be written. */
export function recordLevelWin(progress: MonkeyLevels, id: LevelId, stars: number): MonkeyLevels {
  if (!progress.open.includes(id)) return progress
  const earned = Math.min(3, Math.max(1, Math.floor(stars)))
  const next = nextLevel(id)
  const open = new Set(progress.open)
  if (next) open.add(next)
  return { open: LEVEL_IDS.filter((level) => open.has(level)), stars: { ...progress.stars, [id]: Math.max(progress.stars[id] ?? 0, earned) } }
}
