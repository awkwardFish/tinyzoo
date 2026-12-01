import { parseRise } from './stage.ts'

/** The finale climb plan: from art/v1/rive/monkey/rise-heights.json (README numbers if it is missing). */
const FILES = import.meta.glob('../../../art/v1/rive/monkey/rise-heights.json', { eager: true, import: 'default' }) as Record<string, unknown>

export const RISE = parseRise(Object.values(FILES)[0])
