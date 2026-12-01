import { RISE_STEPS_DEFAULT, parseRiseHeights } from './stage.ts'

/** The finale climb steps: from art/v1/rive/monkey/rise-heights.json when it is in the repo. */
const FILES = import.meta.glob('../../../art/v1/rive/monkey/rise-heights.json', { eager: true, import: 'default' }) as Record<string, unknown>
const fromArt = parseRiseHeights(Object.values(FILES)[0])

export const RISE_STEPS: number[] = fromArt ?? RISE_STEPS_DEFAULT
export const RISE_FROM_ART = fromArt != null
