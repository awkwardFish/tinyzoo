import { LEVEL_COUNT } from './logic.ts'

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
