import { describe, expect, it } from 'vitest'
import { deal, FACES, finishPreview, flip, hintIndex, resolveMismatch, ROUND_SIZES, startPreview } from './logic.ts'

function clearAll(round: number) {
  let state = deal(round, () => 0.5)
  const guard = state.cards.length * 4
  let steps = 0
  while (!state.cleared && steps < guard) {
    steps++
    const start = hintIndex(state)
    if (start == null) break
    const opened = flip(state, start)
    state = opened.state
    const mate = hintIndex(state)
    if (mate == null) break
    const matched = flip(state, mate)
    state = matched.state
    expect(['match', 'round-clear', 'win']).toContain(matched.effect.type)
  }
  return state
}

describe('elephant memory', () => {
  it('deals each round with exactly two of every face', () => {
    for (const [round, pairs] of ROUND_SIZES.entries()) {
      const state = deal(round, () => 0.25)
      expect(state.cards).toHaveLength(pairs * 2)
      const counts = new Map<string, number>()
      for (const card of state.cards) {
        counts.set(card.face, (counts.get(card.face) ?? 0) + 1)
      }
      expect(counts.size).toBe(pairs)
      for (const count of counts.values()) expect(count).toBe(2)
    }
  })

  it('uses a bigger deck on later rounds', () => {
    expect(ROUND_SIZES).toEqual([2, 3, 4])
    expect(FACES.length).toBeGreaterThanOrEqual(4)
  })

  it('flips one card, then celebrates a match without locking', () => {
    let state = deal(0, () => 0.4)
    const first = state.cards.findIndex((card) => !card.up)
    const face = state.cards[first]?.face
    const mate = state.cards.findIndex((card, index) => index !== first && card.face === face)
    const opened = flip(state, first)
    expect(opened.effect).toEqual({ type: 'flip' })
    state = opened.state
    const matched = flip(state, mate)
    expect(matched.effect.type).toBe('match')
    expect(matched.state.cards[first]?.matched).toBe(true)
    expect(matched.state.cards[mate]?.matched).toBe(true)
    expect(matched.state.locked).toBe(false)
    expect(matched.state.won).toBe(false)
  })

  it('shows a mismatch and then gently flips both cards back', () => {
    let state = deal(0, () => 0.2)
    const a = 0
    const b = state.cards.findIndex((card, index) => index !== a && card.face !== state.cards[a]?.face)
    state = flip(state, a).state
    const missed = flip(state, b)
    expect(missed.effect).toEqual({ type: 'mismatch' })
    expect(missed.state.locked).toBe(true)
    const ignored = flip(missed.state, 0)
    expect(ignored.effect).toEqual({ type: 'none' })
    expect(ignored.state).toBe(missed.state)
    const resolved = resolveMismatch(missed.state)
    expect(resolved.locked).toBe(false)
    expect(resolved.open).toEqual([])
    expect(resolved.cards[a]?.up).toBe(false)
    expect(resolved.cards[b]?.up).toBe(false)
    expect(resolveMismatch(resolved)).toBe(resolved)
  })

  it('ignores a second tap on the same card and on matched cards', () => {
    let state = deal(0, () => 0.4)
    const first = 0
    state = flip(state, first).state
    expect(flip(state, first).effect).toEqual({ type: 'none' })
    const face = state.cards[first]?.face
    const mate = state.cards.findIndex((card, index) => index !== first && card.face === face)
    state = flip(state, mate).state
    expect(flip(state, first).effect).toEqual({ type: 'none' })
  })

  it('clears round one without ending the game, and ends on the last round', () => {
    const early = clearAll(0)
    expect(early.cleared).toBe(true)
    expect(early.won).toBe(false)
    const last = clearAll(ROUND_SIZES.length - 1)
    expect(last.won).toBe(true)
    expect(last.cards.every((card) => card.matched)).toBe(true)
  })

  it('peeks at every card and ignores taps until the preview ends', () => {
    const dealt = deal(0, () => 0.2)
    const preview = startPreview(dealt)
    expect(preview.preview).toBe(true)
    expect(preview.locked).toBe(true)
    expect(preview.cards.every((card) => card.up)).toBe(true)
    expect(flip(preview, 0).effect).toEqual({ type: 'none' })
    expect(hintIndex(preview)).toBeNull()
    const ready = finishPreview(preview)
    expect(ready.preview).toBe(false)
    expect(ready.locked).toBe(false)
    expect(ready.cards.every((card) => !card.up)).toBe(true)
    expect(finishPreview(ready)).toBe(ready)
    expect(flip(ready, 0).effect.type).toBe('flip')
  })

  it('points at the matching card once one is face up', () => {
    let state = deal(0, () => 0.15)
    const index = 1
    state = flip(state, index).state
    const hint = hintIndex(state)
    expect(hint).not.toBeNull()
    expect(state.cards[hint ?? -1]?.face).toBe(state.cards[index]?.face)
    expect(hint).not.toBe(index)
    state = flip(state, state.cards.findIndex((card) => card.face !== state.cards[index]?.face)!).state
    expect(hintIndex(state)).toBeNull()
  })
})
