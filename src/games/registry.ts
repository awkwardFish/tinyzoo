import type { AnimalId } from '../core/types.ts'
import { createElephantGame } from './elephant/view.ts'
import { createHippoGame } from './hippo/view.ts'
import { createMonkeyGame } from './monkey/view.ts'
import type { GameModule } from './types.ts'

function asleep(id: AnimalId): GameModule {
  return { id, available: false, intro: 'sleep', hint: 'sleep', win: 'sleep' }
}

/**
 * Elephant, monkey and hippo (Toy Slide) play. The other five stay on the map asleep
 * until their modules land:
 * penguin slides on ice, lion jigsaw, giraffe leaf sizes,
 * panda color baskets, turtle star path.
 */
export const GAMES: Record<AnimalId, GameModule> = {
  elephant: {
    id: 'elephant',
    available: true,
    intro: 'elephantIntro',
    hint: 'elephantHint',
    win: 'elephantWin',
    scene: 'elephant',
    create: createElephantGame,
  },
  penguin: asleep('penguin'),
  lion: asleep('lion'),
  monkey: {
    id: 'monkey',
    available: true,
    intro: 'monkeyIntro',
    hint: 'monkeyHint',
    win: 'monkeyWin',
    scene: 'monkey',
    create: createMonkeyGame,
  },
  giraffe: asleep('giraffe'),
  panda: asleep('panda'),
  hippo: {
    id: 'hippo',
    available: true,
    intro: 'hippoIntro',
    hint: 'hippoHint',
    win: 'hippoWin',
    scene: 'hippo',
    create: createHippoGame,
  },
  turtle: asleep('turtle'),
}
