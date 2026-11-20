import elephant from './characters/elephant.webp'
import giraffe from './characters/giraffe.webp'
import hippo from './characters/hippo.webp'
import lion from './characters/lion.webp'
import monkey from './characters/monkey.webp'
import panda from './characters/panda.webp'
import penguin from './characters/penguin.webp'
import turtle from './characters/turtle.webp'
import type { AnimalId } from '../core/types.ts'

export const CHARACTER_SRC: Record<AnimalId, string> = {
  elephant,
  penguin,
  lion,
  monkey,
  giraffe,
  panda,
  hippo,
  turtle,
}

export function preloadCharacters() {
  for (const src of Object.values(CHARACTER_SRC)) {
    const image = new Image()
    image.decoding = 'async'
    image.src = src
  }
}
