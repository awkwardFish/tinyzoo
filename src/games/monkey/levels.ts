/**
 * Monkey Balloons v4, Phase 1 (games/monkey-balloons/redesign-v4/DESIGN.md, SPEC §7.4 round 3).
 * Levels are data with fixed string ids. The map reads the order from this one list, progress is keyed
 * by id, and each action is one module. `pop` and `climb` run today's v3 code with the v3 level number.
 */
export type LevelId = 'pop-colour' | 'pop-shape' | 'twins' | 'track' | 'pattern' | 'steer' | 'climb'
export type ModuleId = 'pop' | 'twins-rope' | 'track-banana' | 'pattern' | 'steer' | 'climb'
/** Where it is drawn: today's layered clearing (pop, climb), a flat painting from main, or the rising sky. */
export type LevelScene = 'clearing' | 'snow' | 'candy' | 'night' | 'sky'

export interface LevelDef {
  id: LevelId
  module: ModuleId
  scene: LevelScene
  /** The v3 level this one runs, unchanged (pop and climb only). */
  v3?: number
  /** The spoken cue (no words on screen). */
  cue: string
}

export const LEVEL_LIST: readonly LevelDef[] = [
  { id: 'pop-colour', module: 'pop', scene: 'clearing', v3: 1, cue: 'Pop the red balloons!' },
  { id: 'pop-shape', module: 'pop', scene: 'clearing', v3: 4, cue: 'Pop the stars!' },
  { id: 'twins', module: 'twins-rope', scene: 'snow', cue: 'Find the twins!' },
  { id: 'track', module: 'track-banana', scene: 'candy', cue: 'Watch the banana!' },
  { id: 'pattern', module: 'pattern', scene: 'night', cue: 'What comes next?' },
  { id: 'steer', module: 'steer', scene: 'sky', cue: 'Fly up! Miss the branches!' },
  { id: 'climb', module: 'climb', scene: 'clearing', v3: 12, cue: 'Fly up to the bananas!' },
]

export const LEVEL_IDS: readonly LevelId[] = LEVEL_LIST.map((level) => level.id)

export function levelDef(id: LevelId): LevelDef {
  const def = LEVEL_LIST.find((level) => level.id === id)
  if (!def) throw new Error(`Unknown monkey level ${id}`)
  return def
}

/** The level after this one in the map order, or null after the last. */
export function nextLevel(id: LevelId): LevelId | null {
  const at = LEVEL_IDS.indexOf(id)
  return at >= 0 && at + 1 < LEVEL_IDS.length ? LEVEL_IDS[at + 1]! : null
}

export function isLevelId(value: unknown): value is LevelId {
  return typeof value === 'string' && (LEVEL_IDS as readonly string[]).includes(value)
}
