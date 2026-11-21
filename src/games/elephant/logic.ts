import { shuffle } from '../../core/rng.ts'

/** Rounds grow from 2 pairs to 4. There is no fail state. */
export const ROUND_SIZES = [2, 3, 4] as const

/** How long a new deal stays face up before play starts. */
export const PREVIEW_MS = 3000

export const FACES = [
  'apple',
  'banana',
  'orange',
  'grapes',
  'pear',
  'flower',
  'fish',
  'star',
] as const

export type FaceId = (typeof FACES)[number]

export interface Card {
  id: number
  face: FaceId
  up: boolean
  matched: boolean
}

export interface MemoryState {
  round: number
  cards: Card[]
  /** Indices of face-up cards that are not yet matched. */
  open: number[]
  locked: boolean
  /** True while the opening peek is showing. Taps do nothing. */
  preview: boolean
  cleared: boolean
  won: boolean
}

export type MemoryEffect =
  | { type: 'none' }
  | { type: 'flip' }
  | { type: 'match' }
  | { type: 'mismatch' }
  | { type: 'round-clear' }
  | { type: 'win' }

export function deal(round: number, rng: () => number): MemoryState {
  const pairs = ROUND_SIZES[round]
  if (pairs === undefined) throw new Error(`Unknown memory round ${round}`)
  const faces = shuffle([...FACES], rng).slice(0, pairs)
  const cards: Card[] = []
  let id = 0
  for (const face of faces) {
    cards.push({ id: id++, face, up: false, matched: false })
    cards.push({ id: id++, face, up: false, matched: false })
  }
  shuffle(cards, rng)
  return { round, cards, open: [], locked: false, preview: false, cleared: false, won: false }
}

/** Turn every card face up and ignore taps until finishPreview. */
export function startPreview(state: MemoryState): MemoryState {
  if (state.won || state.cleared) return state
  return {
    ...state,
    preview: true,
    locked: true,
    open: [],
    cards: state.cards.map((card) => (card.matched ? card : { ...card, up: true })),
  }
}

/** Flip the peek face down and open the round for play. */
export function finishPreview(state: MemoryState): MemoryState {
  if (!state.preview) return state
  return {
    ...state,
    preview: false,
    locked: false,
    cards: state.cards.map((card) => (card.matched ? card : { ...card, up: false })),
  }
}

export function flip(state: MemoryState, index: number): { state: MemoryState; effect: MemoryEffect } {
  if (state.locked || state.cleared || state.won) return { state, effect: { type: 'none' } }
  const card = state.cards[index]
  if (!card || card.up || card.matched) return { state, effect: { type: 'none' } }

  const cards = state.cards.map((item, i) => (i === index ? { ...item, up: true } : item))
  const open = [...state.open, index]
  if (open.length < 2) {
    return { state: { ...state, cards, open }, effect: { type: 'flip' } }
  }

  const first = cards[open[0] ?? -1]
  const second = cards[open[1] ?? -1]
  if (first && second && first.face === second.face) {
    const matchedCards = cards.map((item, i) =>
      i === open[0] || i === open[1] ? { ...item, matched: true, up: true } : item,
    )
    const all = matchedCards.every((item) => item.matched)
    const won = all && state.round === ROUND_SIZES.length - 1
    const next: MemoryState = {
      ...state,
      cards: matchedCards,
      open: [],
      locked: false,
      cleared: all,
      won,
    }
    if (won) return { state: next, effect: { type: 'win' } }
    if (all) return { state: next, effect: { type: 'round-clear' } }
    return { state: next, effect: { type: 'match' } }
  }

  return { state: { ...state, cards, open, locked: true }, effect: { type: 'mismatch' } }
}

export function resolveMismatch(state: MemoryState): MemoryState {
  if (!state.locked) return state
  const hide = new Set(state.open)
  return {
    ...state,
    locked: false,
    open: [],
    cards: state.cards.map((card, index) => (hide.has(index) ? { ...card, up: false } : card)),
  }
}

/** Prefer the mate of the open card, otherwise any face-down card. */
export function hintIndex(state: MemoryState): number | null {
  if (state.preview || state.locked || state.won || state.cleared) return null
  if (state.open.length === 1) {
    const openIndex = state.open[0] ?? -1
    const face = state.cards[openIndex]?.face
    const match = state.cards.findIndex(
      (card, index) => index !== openIndex && !card.matched && card.face === face,
    )
    if (match >= 0) return match
  }
  const hidden = state.cards.findIndex((card) => !card.up && !card.matched)
  return hidden >= 0 ? hidden : null
}
