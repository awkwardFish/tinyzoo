/**
 * Monkey Balloons v4 (Phase 1): the map is 7 levels keyed by id. Today's v3 L1, L4 and L12 run unchanged as
 * map levels 1, 2 and 7 (their nodes carry data-v3); v3 L2–3 and L5–11 left the list (their code stays).
 */
export const LEVEL_IDS = ['pop-colour', 'pop-shape', 'twins', 'track', 'pattern', 'steer', 'climb'] as const
/** The v3 levels still in the game. */
export const V3_KEPT = [1, 4, 12] as const

/** A save with the first `open` v4 levels open (and v3 fields as a fresh v3 player would have). */
export function v4Save(open = 7) {
  return {
    v: 2,
    stickers: {},
    sfx: 0,
    music: 0,
    voice: false,
    monkey: { unlocked: 1, stars: Array.from({ length: 12 }, () => 0) },
    monkeyLevels: { open: LEVEL_IDS.slice(0, open), stars: {} },
  }
}

/** The map node that runs v3 level n unchanged. */
export const v3Node = (n: number) => `.level-node[data-v3="${n}"]`
